#[derive(Clone, Copy, Debug)]
pub enum SpeakTone {
    Calm,
    Confirm,
    Chat,
    Urgent,
}

#[derive(Clone, Copy, Debug)]
pub struct FxTune {
    pub amount: f32,
    pub chorus: f32,
    pub metal: f32,
    pub cabin: f32,
    pub bright: f32,
}

impl Default for FxTune {
    fn default() -> Self {
        Self {
            amount: 0.62,
            chorus: 1.0,
            metal: 1.0,
            cabin: 1.0,
            bright: 0.55,
        }
    }
}

pub fn apply_ai_fx(samples: &mut [f32], sample_rate: u32, tune: FxTune, tone: SpeakTone) {
    let amount = tune.amount.clamp(0.0, 1.0);
    if amount <= 0.01 || samples.is_empty() {
        return;
    }
    let sr = sample_rate.max(8000) as f32;
    let bright = tune.bright.clamp(0.0, 1.0);
    let base_cut = if matches!(tone, SpeakTone::Urgent) { 5600.0 } else { 6000.0 };
    highpass(samples, sr, 120.0 + 40.0 * (1.0 - bright));
    lowpass(samples, sr, base_cut + bright * 2200.0);
    chorus(samples, sr, (0.010 + 0.008 * amount) * tune.chorus.clamp(0.0, 2.0));
    metallic(samples, sr, 0.045 * amount * tune.metal.clamp(0.0, 2.0));
    cabin_delay(samples, sr, 0.10 * amount * tune.cabin.clamp(0.0, 2.0));
    saturate(samples, 1.0 + 0.35 * amount);
    let peak = samples.iter().fold(0.0f32, |acc, v| acc.max(v.abs())).max(0.001);
    let gain = (0.92 / peak).min(1.35);
    for sample in samples.iter_mut() {
        *sample = (*sample * gain).clamp(-1.0, 1.0);
    }
}

fn highpass(samples: &mut [f32], sr: f32, cutoff: f32) {
    let rc = 1.0 / (2.0 * std::f32::consts::PI * cutoff);
    let dt = 1.0 / sr;
    let alpha = rc / (rc + dt);
    let mut prev_x = 0.0;
    let mut prev_y = 0.0;
    for sample in samples.iter_mut() {
        let x = *sample;
        let y = alpha * (prev_y + x - prev_x);
        prev_x = x;
        prev_y = y;
        *sample = y;
    }
}

fn lowpass(samples: &mut [f32], sr: f32, cutoff: f32) {
    let rc = 1.0 / (2.0 * std::f32::consts::PI * cutoff);
    let dt = 1.0 / sr;
    let alpha = dt / (rc + dt);
    let mut prev = 0.0;
    for sample in samples.iter_mut() {
        prev += alpha * (*sample - prev);
        *sample = prev;
    }
}

fn chorus(samples: &mut [f32], sr: f32, mix: f32) {
    let base = (0.012 * sr) as usize;
    let depth = (0.0035 * sr) as usize;
    let mut delayed = vec![0.0; samples.len()];
    for i in 0..samples.len() {
        let lfo = ((i as f32 / sr) * 0.85 * std::f32::consts::TAU).sin();
        let offset = base + ((lfo * 0.5 + 0.5) * depth as f32) as usize;
        delayed[i] = if i > offset { samples[i - offset] } else { 0.0 };
    }
    for i in 0..samples.len() {
        samples[i] = samples[i] * (1.0 - mix) + delayed[i] * mix;
    }
}

fn metallic(samples: &mut [f32], sr: f32, mix: f32) {
    for i in 0..samples.len() {
        let carrier = ((i as f32 / sr) * 92.0 * std::f32::consts::TAU).sin();
        samples[i] = samples[i] * (1.0 - mix) + samples[i] * carrier * mix;
    }
}

fn cabin_delay(samples: &mut [f32], sr: f32, mix: f32) {
    let delay = (0.046 * sr) as usize;
    if delay == 0 || delay >= samples.len() {
        return;
    }
    for i in delay..samples.len() {
        samples[i] += samples[i - delay] * mix;
    }
}

fn saturate(samples: &mut [f32], drive: f32) {
    for sample in samples.iter_mut() {
        *sample = (*sample * drive).tanh();
    }
}
