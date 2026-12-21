use crate::neural_tts::CatalogVoice;
use crate::voice_fx::{apply_ai_fx, FxTune, SpeakTone};
use parking_lot::Mutex as CatalogMutex;
use rodio::Source;
use serde::Serialize;
use std::{
    fs,
    io::Cursor,
    process::Command,
    sync::{
        atomic::{AtomicU64, Ordering},
        Arc, Mutex,
    },
    thread,
    time::Duration,
};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

const CREATE_NO_WINDOW: u32 = 0x0800_0000;

fn hidden_powershell() -> Command {
    let mut command = Command::new("powershell");
    command.args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden"]);
    #[cfg(windows)]
    command.creation_flags(CREATE_NO_WINDOW);
    command
}

#[derive(Clone, Debug, Serialize)]
pub struct VoiceInfo {
    pub id: String,
    pub name: String,
    pub lang: String,
    pub gender: String,
    pub engine: String,
    pub styles: Vec<String>,
}

#[derive(Clone, Debug)]
pub struct VoiceTune {
    pub rate: f32,
    pub volume: f32,
    pub pitch: f32,
    pub style: String,
    pub profile: String,
    pub fx: FxTune,
    pub blend_voice: String,
    pub blend: f32,
}

static SPEAK_LOCK: Mutex<()> = Mutex::new(());
static CATALOG: CatalogMutex<Option<Vec<CatalogVoice>>> = CatalogMutex::new(None);
static SPEAK_TOKEN: AtomicU64 = AtomicU64::new(1);
static ACTIVE_SINK: Mutex<Option<Arc<rodio::Sink>>> = Mutex::new(None);
static RENDER_CACHE: Mutex<Vec<(String, Vec<f32>, u32)>> = Mutex::new(Vec::new());

pub fn token() -> u64 {
    SPEAK_TOKEN.load(Ordering::SeqCst)
}

pub fn halt() {
    SPEAK_TOKEN.fetch_add(1, Ordering::SeqCst);
    if let Ok(mut active) = ACTIVE_SINK.lock() {
        if let Some(sink) = active.take() {
            sink.stop();
        }
    }
}

fn cancelled(token: u64) -> bool {
    SPEAK_TOKEN.load(Ordering::SeqCst) != token
}

pub async fn list_voices() -> Vec<VoiceInfo> {
    let catalog = match crate::neural_tts::fetch_catalog().await {
        Ok(list) => {
            *CATALOG.lock() = Some(list.clone());
            list
        }
        Err(_) => CATALOG
            .lock()
            .clone()
            .unwrap_or_else(crate::neural_tts::fallback_catalog),
    };
    let local = tokio::task::spawn_blocking(|| {
        let mut voices = list_onecore();
        voices.extend(list_desktop());
        voices
    })
    .await
    .unwrap_or_default();
    let mut voices: Vec<VoiceInfo> = catalog.into_iter().map(from_catalog).collect();
    voices.extend(local);
    voices.dedup_by(|a, b| a.id == b.id);
    voices
}

fn from_catalog(voice: CatalogVoice) -> VoiceInfo {
    VoiceInfo {
        id: format!("neural:{}", voice.short_name),
        name: voice.name,
        lang: voice.lang,
        gender: voice.gender,
        engine: "neural".into(),
        styles: voice.styles,
    }
}

pub fn default_zh_voice() -> String {
    "neural:zh-CN-XiaoxiaoNeural".into()
}

pub fn default_en_voice() -> String {
    "neural:en-US-JennyNeural".into()
}

pub fn speak(text: &str, voice_id: &str, tune: &VoiceTune, tone: SpeakTone) -> Result<(), String> {
    speak_token(text, voice_id, tune, tone, token())
}

pub fn speak_token(
    text: &str,
    voice_id: &str,
    tune: &VoiceTune,
    tone: SpeakTone,
    token: u64,
) -> Result<(), String> {
    if text.trim().is_empty() || cancelled(token) {
        return Ok(());
    }
    let (samples, sample_rate) = cached_render(text, voice_id, tune, tone, false)?;
    if cancelled(token) {
        return Ok(());
    }
    let _guard = SPEAK_LOCK.lock().map_err(|e| e.to_string())?;
    if cancelled(token) {
        return Ok(());
    }
    play_samples(samples, sample_rate, tune.volume, token)
}

pub fn prefetch(text: &str, voice_id: &str, tune: &VoiceTune, tone: SpeakTone) {
    if text.trim().is_empty() {
        return;
    }
    let _ = cached_render(text, voice_id, tune, tone, true);
}

fn cache_key(text: &str, voice_id: &str, tune: &VoiceTune, tone: SpeakTone) -> String {
    format!(
        "{voice_id}|{}|{}|{}|{}|{:?}|{text}",
        tune.rate, tune.pitch, tune.style, tune.blend_voice, tone
    )
}

fn cached_render(
    text: &str,
    voice_id: &str,
    tune: &VoiceTune,
    tone: SpeakTone,
    store: bool,
) -> Result<(Vec<f32>, u32), String> {
    let key = cache_key(text, voice_id, tune, tone);
    if let Ok(mut cache) = RENDER_CACHE.lock() {
        if let Some(index) = cache.iter().position(|item| item.0 == key) {
            let (_, samples, sample_rate) = cache.remove(index);
            return Ok((samples, sample_rate));
        }
    }
    let rendered = render(text, voice_id, tune, tone)?;
    if store {
        if let Ok(mut cache) = RENDER_CACHE.lock() {
            cache.push((key, rendered.0.clone(), rendered.1));
            if cache.len() > 12 {
                cache.remove(0);
            }
        }
    }
    Ok(rendered)
}

fn list_onecore() -> Vec<VoiceInfo> {
    let output = hidden_powershell()
        .args([
            "-Command",
            "Add-Type -AssemblyName System.Runtime.WindowsRuntime; $null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]; [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | ForEach-Object { $_.Id + '|' + $_.DisplayName + '|' + $_.Language + '|' + $_.Gender }",
        ])
        .output();
    let Ok(output) = output else {
        return Vec::new();
    };
    String::from_utf8_lossy(&output.stdout)
        .lines()
        .filter_map(|line| {
            let mut parts = line.split('|');
            let id = parts.next()?.trim();
            let name = parts.next()?.trim();
            let lang = parts.next()?.trim();
            let gender = parts.next().unwrap_or("Unknown").trim();
            if name.is_empty() {
                return None;
            }
            Some(VoiceInfo {
                id: id.to_owned(),
                name: name.to_owned(),
                lang: lang.to_owned(),
                gender: gender.to_owned(),
                engine: "onecore".into(),
                styles: Vec::new(),
            })
        })
        .collect()
}

fn list_desktop() -> Vec<VoiceInfo> {
    let output = hidden_powershell()
        .args([
            "-Command",
            "Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name + '|' + $_.VoiceInfo.Culture + '|' + $_.VoiceInfo.Gender }",
        ])
        .output();
    let Ok(output) = output else {
        return Vec::new();
    };
    String::from_utf8_lossy(&output.stdout)
        .lines()
        .filter_map(|line| {
            let mut parts = line.split('|');
            let name = parts.next()?.trim();
            let lang = parts.next()?.trim();
            let gender = parts.next().unwrap_or("Unknown").trim();
            if name.is_empty() {
                return None;
            }
            Some(VoiceInfo {
                id: format!("desktop:{name}"),
                name: name.to_owned(),
                lang: lang.to_owned(),
                gender: gender.to_owned(),
                engine: "desktop".into(),
                styles: Vec::new(),
            })
        })
        .collect()
}

fn render(
    text: &str,
    voice_id: &str,
    tune: &VoiceTune,
    tone: SpeakTone,
) -> Result<(Vec<f32>, u32), String> {
    let (mut samples, sample_rate) = decode_voice(text, voice_id, tune, tone)?;
    if tune.blend > 0.01 && !tune.blend_voice.is_empty() && tune.blend_voice != voice_id {
        if let Ok((other, other_rate)) = decode_voice(text, &tune.blend_voice, tune, tone) {
            let mixed = resample(&other, other_rate, sample_rate);
            let blend = tune.blend.clamp(0.0, 0.85);
            let len = samples.len().max(mixed.len());
            samples.resize(len, 0.0);
            for i in 0..len {
                let b = *mixed.get(i).unwrap_or(&0.0);
                samples[i] = samples[i] * (1.0 - blend) + b * blend;
            }
        }
    }
    if tune.profile != "raw" {
        apply_ai_fx(&mut samples, sample_rate, tune.fx, tone);
    }
    Ok((samples, sample_rate))
}

fn decode_voice(
    text: &str,
    voice_id: &str,
    tune: &VoiceTune,
    tone: SpeakTone,
) -> Result<(Vec<f32>, u32), String> {
    let audio = synthesize(text, voice_id, tune, tone)?;
    decode_mono(&audio)
}

fn synthesize(text: &str, voice_id: &str, tune: &VoiceTune, tone: SpeakTone) -> Result<Vec<u8>, String> {
    if voice_id.starts_with("neural:") {
        match crate::neural_tts::synthesize(text, voice_id, tune.rate, tune.pitch, &tune.style, tone) {
            Ok(audio) => return Ok(audio),
            Err(_) => {
                let fallback = if voice_id.contains("zh-") {
                    local_zh_fallback()
                } else {
                    local_en_fallback()
                };
                return synthesize_local(text, &fallback, tune.rate, tune.volume);
            }
        }
    }
    synthesize_local(text, voice_id, tune.rate, tune.volume)
}

fn decode_mono(bytes: &[u8]) -> Result<(Vec<f32>, u32), String> {
    let cursor = Cursor::new(bytes.to_vec());
    let decoder = rodio::Decoder::new(cursor).map_err(|e| e.to_string())?;
    let channels = decoder.channels();
    let sample_rate = decoder.sample_rate();
    let mut samples: Vec<f32> = decoder.convert_samples::<f32>().collect();
    if channels > 1 {
        samples = samples
            .chunks(channels as usize)
            .map(|frame| frame.iter().sum::<f32>() / channels as f32)
            .collect();
    }
    Ok((samples, sample_rate))
}

fn resample(samples: &[f32], from: u32, to: u32) -> Vec<f32> {
    if from == to || samples.is_empty() {
        return samples.to_vec();
    }
    let ratio = from as f32 / to as f32;
    let out_len = ((samples.len() as f32) / ratio).round() as usize;
    (0..out_len)
        .map(|i| {
            let src = i as f32 * ratio;
            let idx = src.floor() as usize;
            let frac = src - idx as f32;
            let a = samples.get(idx).copied().unwrap_or(0.0);
            let b = samples.get(idx + 1).copied().unwrap_or(a);
            a + (b - a) * frac
        })
        .collect()
}

fn synthesize_local(text: &str, voice_id: &str, rate: f32, volume: f32) -> Result<Vec<u8>, String> {
    if voice_id.starts_with("desktop:") {
        synthesize_desktop(text, voice_id.trim_start_matches("desktop:"), rate, volume)
    } else {
        synthesize_onecore(text, voice_id, rate, volume)
    }
}

fn local_zh_fallback() -> String {
    list_onecore()
        .into_iter()
        .find(|item| item.name.contains("Yaoyao") || item.lang.starts_with("zh"))
        .map(|item| item.id)
        .unwrap_or_default()
}

fn local_en_fallback() -> String {
    list_desktop()
        .into_iter()
        .chain(list_onecore())
        .find(|item| item.lang.starts_with("en"))
        .map(|item| item.id)
        .unwrap_or_else(|| "desktop:Microsoft Zira Desktop".into())
}

fn synthesize_onecore(text: &str, voice_id: &str, rate: f32, volume: f32) -> Result<Vec<u8>, String> {
    let path = std::env::temp_dir().join(format!("sct-onecore-{}.wav", std::process::id()));
    let voice_name = list_onecore()
        .into_iter()
        .find(|voice| voice.id == voice_id || voice.name == voice_id)
        .map(|voice| voice.name)
        .unwrap_or_else(|| "Microsoft Yaoyao".into());
    let script = format!(
        r#"
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
$synth = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::new()
$voice = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object {{ $_.DisplayName -eq '{voice}' -or $_.Id -eq '{id}' }} | Select-Object -First 1
if ($voice) {{ $synth.Voice = $voice }}
$synth.Options.SpeakingRate = {rate}
$synth.Options.AudioVolume = {volume}
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {{ $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' }} | Select-Object -First 1
$op = $synth.SynthesizeTextToStreamAsync('{text}')
$task = $asTask.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream]).Invoke($null, @($op))
$task.Wait()
$stream = $task.Result
$reader = [Windows.Storage.Streams.DataReader]::new($stream.GetInputStreamAt(0))
$loadOp = $reader.LoadAsync([uint32]$stream.Size)
$loadTask = $asTask.MakeGenericMethod([uint32]).Invoke($null, @($loadOp))
$loadTask.Wait()
$bytes = New-Object byte[] $stream.Size
$reader.ReadBytes($bytes)
[IO.File]::WriteAllBytes('{path}', $bytes)
"#,
        voice = escape_ps(&voice_name),
        id = escape_ps(voice_id),
        rate = rate.clamp(0.5, 2.0),
        volume = volume.clamp(0.0, 1.0),
        text = escape_ps(text),
        path = escape_ps(&path.to_string_lossy()),
    );
    let status = hidden_powershell()
        .args(["-Command", &script])
        .status()
        .map_err(|e| e.to_string())?;
    if !status.success() {
        return Err("中文语音合成失败。".into());
    }
    let bytes = fs::read(&path).map_err(|e| e.to_string())?;
    let _ = fs::remove_file(path);
    Ok(bytes)
}

fn synthesize_desktop(text: &str, voice_name: &str, rate: f32, volume: f32) -> Result<Vec<u8>, String> {
    let path = std::env::temp_dir().join(format!("sct-tts-{}.wav", std::process::id()));
    let sapi_rate = ((rate.clamp(0.5, 2.0) - 1.0) * 10.0).round() as i32;
    let sapi_volume = (volume.clamp(0.0, 1.0) * 100.0).round() as i32;
    let script = format!(
        "Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SelectVoice('{voice}'); $s.Rate = {rate}; $s.Volume = {volume}; $s.SetOutputToWaveFile('{path}'); $s.Speak('{text}'); $s.Dispose();",
        voice = escape_ps(voice_name),
        rate = sapi_rate.clamp(-10, 10),
        volume = sapi_volume,
        path = escape_ps(&path.to_string_lossy()),
        text = escape_ps(text),
    );
    let status = hidden_powershell()
        .args(["-Command", &script])
        .status()
        .map_err(|e| e.to_string())?;
    if !status.success() {
        return Err("英文语音合成失败。".into());
    }
    let bytes = fs::read(&path).map_err(|e| e.to_string())?;
    let _ = fs::remove_file(path);
    Ok(bytes)
}

fn play_samples(mut samples: Vec<f32>, sample_rate: u32, volume: f32, token: u64) -> Result<(), String> {
    let volume = volume.clamp(0.0, 1.0);
    for sample in samples.iter_mut() {
        *sample *= volume;
    }
    let (_stream, handle) = rodio::OutputStream::try_default().map_err(|e| e.to_string())?;
    let sink = Arc::new(rodio::Sink::try_new(&handle).map_err(|e| e.to_string())?);
    sink.append(rodio::buffer::SamplesBuffer::new(1, sample_rate, samples));
    if let Ok(mut active) = ACTIVE_SINK.lock() {
        *active = Some(sink.clone());
    }
    while !sink.empty() {
        if cancelled(token) {
            sink.stop();
            break;
        }
        thread::sleep(Duration::from_millis(20));
    }
    if let Ok(mut active) = ACTIVE_SINK.lock() {
        if active.as_ref().is_some_and(|current| Arc::ptr_eq(current, &sink)) {
            *active = None;
        }
    }
    if !cancelled(token) {
        thread::sleep(Duration::from_millis(40));
    }
    Ok(())
}

fn escape_ps(value: &str) -> String {
    value.replace('\'', "''")
}
