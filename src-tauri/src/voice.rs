use crate::voice_fx::{apply_ai_fx, SpeakTone};
use rodio::Source;
use serde::Serialize;
use std::{
    fs,
    io::Cursor,
    process::Command,
    sync::Mutex,
    thread,
    time::Duration,
};

#[derive(Clone, Debug, Serialize)]
pub struct VoiceInfo {
    pub id: String,
    pub name: String,
    pub lang: String,
    pub gender: String,
    pub engine: String,
}

static SPEAK_LOCK: Mutex<()> = Mutex::new(());

pub fn list_voices() -> Vec<VoiceInfo> {
    let mut voices = neural_voices();
    voices.extend(list_onecore());
    voices.extend(list_desktop());
    voices.dedup_by(|a, b| a.id == b.id);
    voices
}

fn neural_voices() -> Vec<VoiceInfo> {
    vec![
        neural("zh-CN-XiaoxiaoNeural", "晓晓 · 舰载神经", "zh-CN", "Female"),
        neural("zh-CN-YunxiNeural", "云希 · 舰载神经", "zh-CN", "Male"),
        neural("zh-CN-YunyangNeural", "云扬 · 舰载神经", "zh-CN", "Male"),
        neural("en-US-JennyNeural", "Jenny · Ship AI", "en-US", "Female"),
        neural("en-US-AriaNeural", "Aria · Ship AI", "en-US", "Female"),
        neural("en-US-GuyNeural", "Guy · Ship AI", "en-US", "Male"),
    ]
}

fn neural(id: &str, name: &str, lang: &str, gender: &str) -> VoiceInfo {
    VoiceInfo {
        id: format!("neural:{id}"),
        name: name.into(),
        lang: lang.into(),
        gender: gender.into(),
        engine: "neural".into(),
    }
}

pub fn default_zh_voice() -> String {
    "neural:zh-CN-XiaoxiaoNeural".into()
}

pub fn default_en_voice() -> String {
    "neural:en-US-JennyNeural".into()
}

pub fn speak(
    text: &str,
    voice_id: &str,
    rate: f32,
    volume: f32,
    profile: &str,
    fx_amount: f32,
    tone: SpeakTone,
) -> Result<(), String> {
    if text.trim().is_empty() {
        return Ok(());
    }
    let _guard = SPEAK_LOCK.lock().map_err(|e| e.to_string())?;
    let audio = synthesize(text, voice_id, rate, volume, tone)?;
    play_audio(&audio, volume, profile, fx_amount, tone)
}

fn list_onecore() -> Vec<VoiceInfo> {
    let output = Command::new("powershell")
        .args([
            "-NoProfile",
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
            })
        })
        .collect()
}

fn list_desktop() -> Vec<VoiceInfo> {
    let output = Command::new("powershell")
        .args([
            "-NoProfile",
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
            })
        })
        .collect()
}

fn synthesize(
    text: &str,
    voice_id: &str,
    rate: f32,
    volume: f32,
    tone: SpeakTone,
) -> Result<Vec<u8>, String> {
    if voice_id.starts_with("neural:") {
        match crate::neural_tts::synthesize(text, voice_id, rate, tone) {
            Ok(audio) => return Ok(audio),
            Err(_) => {
                let fallback = if voice_id.contains("zh-") {
                    local_zh_fallback()
                } else {
                    local_en_fallback()
                };
                return synthesize_local(text, &fallback, rate, volume);
            }
        }
    }
    synthesize_local(text, voice_id, rate, volume)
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
    let status = Command::new("powershell")
        .args(["-NoProfile", "-Command", &script])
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
    let status = Command::new("powershell")
        .args(["-NoProfile", "-Command", &script])
        .status()
        .map_err(|e| e.to_string())?;
    if !status.success() {
        return Err("英文语音合成失败。".into());
    }
    let bytes = fs::read(&path).map_err(|e| e.to_string())?;
    let _ = fs::remove_file(path);
    Ok(bytes)
}

fn play_audio(
    bytes: &[u8],
    volume: f32,
    profile: &str,
    fx_amount: f32,
    tone: SpeakTone,
) -> Result<(), String> {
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
    if profile != "raw" {
        apply_ai_fx(&mut samples, sample_rate, fx_amount, tone);
    }
    let volume = volume.clamp(0.0, 1.0);
    for sample in samples.iter_mut() {
        *sample *= volume;
    }
    let (_stream, handle) = rodio::OutputStream::try_default().map_err(|e| e.to_string())?;
    let sink = rodio::Sink::try_new(&handle).map_err(|e| e.to_string())?;
    sink.append(rodio::buffer::SamplesBuffer::new(1, sample_rate, samples));
    sink.sleep_until_end();
    thread::sleep(Duration::from_millis(40));
    Ok(())
}

fn escape_ps(value: &str) -> String {
    value.replace('\'', "''")
}
