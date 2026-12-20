use crate::voice_fx::SpeakTone;
use std::time::{SystemTime, UNIX_EPOCH};
use tungstenite::{client::IntoClientRequest, connect, Message};
use uuid::Uuid;

const TRUSTED_CLIENT_TOKEN: &str = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
const CHROMIUM_FULL_VERSION: &str = "143.0.3650.75";
const WIN_EPOCH: f64 = 11_644_473_600.0;

pub fn synthesize(text: &str, voice: &str, rate: f32, tone: SpeakTone) -> Result<Vec<u8>, String> {
    let voice_name = voice.trim_start_matches("neural:");
    let lang = if voice_name.starts_with("zh-") {
        "zh-CN"
    } else {
        "en-US"
    };
    let ssml = build_ssml(text, voice_name, lang, rate, tone);
    match synthesize_ssml(&ssml) {
        Ok(audio) => Ok(audio),
        Err(_) => synthesize_ssml(&plain_ssml(text, voice_name, lang, rate)),
    }
}

fn synthesize_ssml(ssml: &str) -> Result<Vec<u8>, String> {
    let connection_id = Uuid::new_v4().simple().to_string();
    let gec = generate_sec_ms_gec_v2(now_unix());
    let url = format!(
        "wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken={TRUSTED_CLIENT_TOKEN}&ConnectionId={connection_id}&Sec-MS-GEC={gec}&Sec-MS-GEC-Version=2-{CHROMIUM_FULL_VERSION}"
    );
    let mut request = url.into_client_request().map_err(|e| e.to_string())?;
    let headers = request.headers_mut();
    headers.insert("Pragma", "no-cache".parse().unwrap());
    headers.insert("Cache-Control", "no-cache".parse().unwrap());
    headers.insert(
        "Origin",
        "chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold"
            .parse()
            .unwrap(),
    );
    headers.insert(
        "User-Agent",
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0"
            .parse()
            .unwrap(),
    );
    headers.insert(
        "Cookie",
        format!("muid={};", Uuid::new_v4().simple().to_string().to_uppercase())
            .parse()
            .unwrap(),
    );
    let (mut socket, _) = connect(request).map_err(|e| format!("神经语音连接失败: {e}"))?;
    let stamp = timestamp();
    let config = format!(
        "X-Timestamp:{stamp}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n{{\"context\":{{\"synthesis\":{{\"audio\":{{\"metadataoptions\":{{\"sentenceBoundaryEnabled\":false,\"wordBoundaryEnabled\":false}},\"outputFormat\":\"audio-24khz-48kbitrate-mono-mp3\"}}}}}}}}\r\n"
    );
    socket
        .send(Message::Text(config.into()))
        .map_err(|e| e.to_string())?;
    let ssml_msg = format!(
        "X-RequestId:{connection_id}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:{stamp}\r\nPath:ssml\r\n\r\n{ssml}"
    );
    socket
        .send(Message::Text(ssml_msg.into()))
        .map_err(|e| e.to_string())?;

    let mut audio = Vec::new();
    loop {
        let message = socket.read().map_err(|e| e.to_string())?;
        match message {
            Message::Text(text) => {
                if text.contains("Path:turn.end") {
                    break;
                }
            }
            Message::Binary(bin) => {
                if bin.len() < 2 {
                    continue;
                }
                let header_len = u16::from_be_bytes([bin[0], bin[1]]) as usize;
                if bin.len() < 2 + header_len {
                    continue;
                }
                let header = String::from_utf8_lossy(&bin[2..2 + header_len]);
                if header.contains("Path:audio") {
                    audio.extend_from_slice(&bin[2 + header_len..]);
                }
            }
            Message::Close(_) => break,
            _ => {}
        }
    }
    let _ = socket.close(None);
    if audio.is_empty() {
        Err("神经语音没有返回音频。".into())
    } else {
        Ok(audio)
    }
}

fn build_ssml(text: &str, voice: &str, lang: &str, rate: f32, tone: SpeakTone) -> String {
    let style = style_for(voice, tone);
    let (prosody_rate, pitch) = match tone {
        SpeakTone::Calm => ("-4%", "-1%"),
        SpeakTone::Confirm => ("+2%", "0%"),
        SpeakTone::Chat => ("0%", "0%"),
        SpeakTone::Urgent => ("+10%", "+2%"),
    };
    let rate_pct = (((rate.clamp(0.5, 2.0) - 1.0) * 100.0).round() as i32).clamp(-40, 40);
    let body = format!(
        "<prosody rate='{prosody_rate}' pitch='{pitch}'>{}</prosody>",
        xml_escape(text)
    );
    let inner = if let Some(style) = style {
        format!("<mstts:express-as style='{style}'>{body}</mstts:express-as>")
    } else {
        body
    };
    format!(
        "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xmlns:mstts='https://www.w3.org/2001/mstts' xml:lang='{lang}'><voice name='{voice}'><prosody rate='{rate_pct:+}%'>{inner}</prosody></voice></speak>"
    )
}

fn plain_ssml(text: &str, voice: &str, lang: &str, rate: f32) -> String {
    let rate_pct = (((rate.clamp(0.5, 2.0) - 1.0) * 100.0).round() as i32).clamp(-40, 40);
    format!(
        "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='{lang}'><voice name='{voice}'><prosody rate='{rate_pct:+}%'>{}</prosody></voice></speak>",
        xml_escape(text)
    )
}

fn style_for(voice: &str, tone: SpeakTone) -> Option<&'static str> {
    let styles: &[&str] = if voice.contains("Xiaoxiao") {
        &["calm", "assistant", "gentle", "serious", "fearful", "chat"]
    } else if voice.contains("Yunxi") {
        &["calm", "assistant", "serious", "fearful", "chat", "narration"]
    } else if voice.contains("Jenny") || voice.contains("Aria") {
        &["assistant", "friendly", "chat", "customerservice", "hopeful"]
    } else if voice.contains("Guy") {
        &["assistant", "newscast", "serious"]
    } else {
        &[]
    };
    let wanted = match tone {
        SpeakTone::Calm => ["calm", "gentle", "friendly", "assistant"],
        SpeakTone::Confirm => ["assistant", "calm", "friendly", "newscast"],
        SpeakTone::Chat => ["chat", "assistant", "friendly", "calm"],
        SpeakTone::Urgent => ["serious", "fearful", "assistant", "newscast"],
    };
    wanted.into_iter().find(|style| styles.contains(style))
}

fn xml_escape(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('\'', "&apos;")
        .replace('"', "&quot;")
}

fn timestamp() -> String {
    chrono_like_now()
}

fn chrono_like_now() -> String {
    // Edge accepts an RFC-like timestamp; HTTP date is sufficient.
    let secs = now_unix() as i64;
    format!("{secs}")
}

fn now_unix() -> f64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs_f64())
        .unwrap_or(0.0)
}

pub fn generate_sec_ms_gec_v2(unix_timestamp: f64) -> String {
    let mut ticks = unix_timestamp + WIN_EPOCH;
    ticks -= ticks % 300.0;
    ticks *= 1e9 / 100.0;
    let payload = format!("{:.0}{TRUSTED_CLIENT_TOKEN}", ticks);
    let (cs64, sha) = token_hash(payload.as_bytes());
    format!("{cs64}-{sha}")
}

fn token_hash(data: &[u8]) -> (String, String) {
    let digest = sha256_digest(data);
    let cs64 = cs64_digest(data, &digest);
    (hex_upper(&cs64), hex_upper(&digest))
}

fn hex_upper(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02X}")).collect()
}

const U32_MASK: u32 = 0xFFFF_FFFF;
const SHA256_INITIAL: [u32; 8] = [
    0x6A09E667, 0xBB67AE85, 0x3C6EF372, 0xA54FF53A, 0x510E527F, 0x9B05688C, 0x1F83D9AB, 0x5BE0CD19,
];
const SHA256_STATE: [u32; 8] = [
    0xFD9FBEA2, 0x91243CE7, 0xBE499094, 0xCD2E1E0A, 0x6C006F49, 0x04BD35AB, 0xFEB0A7E4, 0x03EFFBD2,
];
const SHA256_SCHEDULE: [u32; 14] = [
    0xEB24BF9E, 0x1558691F, 0xA0C09EE2, 0x0CFA32BA, 0xA622EE8C, 0xD1DD9491, 0xC0DD25A0, 0xF9E70AB6,
    0xF0C31573, 0x7058CE4E, 0x7188E606, 0x00E5AB33, 0xD258B060, 0x72766564,
];
const SHA256_ROUND: [u32; 64] = [
    0x428A2F98, 0x71374491, 0xB5C0FBCF, 0xE9B5DBA5, 0x3956C25B, 0x59F111F1, 0x923F82A4, 0xAB1C5ED5,
    0xD807AA98, 0x12835B01, 0x243185BE, 0x550C7DC3, 0x72BE5D74, 0x80DEB1FE, 0x9BDC06A7, 0xC19BF174,
    0xE49B69C1, 0xEFBE4786, 0x0FC19DC6, 0x240CA1CC, 0x2DE92C6F, 0x4A7484AA, 0x5CB0A9DC, 0x76F988DA,
    0x983E5152, 0xA831C66D, 0xB00327C8, 0xBF597FC7, 0xC6E00BF3, 0xD5A79147, 0x06CA6351, 0x14292967,
    0x27B70A85, 0x2E1B2138, 0x4D2C6DFC, 0x53380D13, 0x650A7354, 0x766A0ABB, 0x81C2C92E, 0x92722C85,
    0xA2BFE8A1, 0xA81A664B, 0xC24B8B70, 0xC76C51A3, 0xD192E819, 0xD6990624, 0xF40E3585, 0x106AA070,
    0x19A4C116, 0x1E376C08, 0x2748774C, 0x34B0BCB5, 0x391C0CB3, 0x4ED8AA4A, 0x5B9CCA4F, 0x682E6FF3,
    0x748F82EE, 0x78A5636F, 0x84C87814, 0x8CC70208, 0x90BEFFFA, 0xA4506CEB, 0xBEF9A3F7, 0xC67178F2,
];
const SHA256_ADJUSTMENT: u32 = 0xC9DC06A7;
const SHA256_SIGMA0_ADJUSTMENT: u32 = 0x059C0B80;
const SHA256_SIGMA1_ADJUSTMENT: u32 = 0x000B92C0;

fn rol16(value: u32) -> u32 {
    value.rotate_left(16)
}

fn sigma0(value: u32) -> u32 {
    value.rotate_right(7) ^ value.rotate_right(18) ^ (value >> 3)
}

fn sigma1(value: u32) -> u32 {
    value.rotate_right(17) ^ value.rotate_right(19) ^ (value >> 10)
}

fn sha256_rounds(state: [u32; 8], words: &[u32], first_round: usize) -> [u32; 8] {
    let mut a = state[0];
    let mut b = state[1];
    let mut c = state[2];
    let mut d = state[3];
    let mut e = state[4];
    let mut f = state[5];
    let mut g = state[6];
    let mut h = state[7];
    let mut constants = SHA256_ROUND;
    if first_round == 14 {
        constants[14] = SHA256_ADJUSTMENT;
    }
    for index in first_round..64 {
        let t1 = h
            .wrapping_add(e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25))
            .wrapping_add(g ^ (e & (f ^ g)))
            .wrapping_add(constants[index])
            .wrapping_add(words[index]);
        let t2 = (a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22))
            .wrapping_add((a & b) | (c & (a | b)));
        h = g;
        g = f;
        f = e;
        e = d.wrapping_add(t1);
        d = c;
        c = b;
        b = a;
        a = t1.wrapping_add(t2);
    }
    [a, b, c, d, e, f, g, h]
}

fn expand_schedule(words: &mut Vec<u32>, first_word: usize) {
    for index in first_word..64 {
        let x = words[index - 2];
        let y = words[index - 15];
        let next = sigma1(x)
            .wrapping_add(words[index - 7])
            .wrapping_add(sigma0(y))
            .wrapping_add(words[index - 16]);
        words.push(next);
    }
}

fn sha256_init(data: &[u8]) -> [u32; 8] {
    let mut words = vec![0u32; 14];
    words.push(u32::from_be_bytes([0, data[0], data[1], data[2]]));
    words.push(u32::from_be_bytes([data[3], data[4], data[5], data[6]]));
    for index in 16..30 {
        let mut value = SHA256_SCHEDULE[index - 16];
        if index - 2 >= 14 {
            value = value.wrapping_add(if index == 16 {
                sigma1(words[index - 2]) ^ SHA256_SIGMA1_ADJUSTMENT
            } else {
                sigma1(words[index - 2])
            });
        }
        if index - 7 >= 14 {
            value = value.wrapping_add(words[index - 7]);
        }
        if index - 15 >= 14 {
            value = value.wrapping_add(if index == 29 {
                sigma0(words[index - 15]) ^ SHA256_SIGMA0_ADJUSTMENT
            } else {
                sigma0(words[index - 15])
            });
        }
        words.push(value);
    }
    words.push(
        sigma1(words[28])
            .wrapping_add(words[23])
            .wrapping_add(sigma0(words[15]))
            .wrapping_add(words[14])
            .wrapping_add(SHA256_ADJUSTMENT)
            .wrapping_sub(SHA256_ROUND[14]),
    );
    expand_schedule(&mut words, 31);
    let working = sha256_rounds(SHA256_STATE, &words, 14);
    let mut out = [0u32; 8];
    for i in 0..8 {
        out[i] = SHA256_INITIAL[i].wrapping_add(working[i]);
    }
    out
}

fn sha256_digest(data: &[u8]) -> [u8; 32] {
    let length = 57 + data.len();
    let mut padded = data[7..].to_vec();
    padded.push(0x80);
    while (padded.len() % 64) != 56 {
        padded.push(0);
    }
    padded.extend_from_slice(&(length as u64 * 8).to_be_bytes());
    let mut state = sha256_init(data);
    for chunk in padded.chunks(64) {
        let mut words = Vec::with_capacity(64);
        for i in 0..16 {
            let start = i * 4;
            words.push(u32::from_be_bytes([
                chunk[start],
                chunk[start + 1],
                chunk[start + 2],
                chunk[start + 3],
            ]));
        }
        expand_schedule(&mut words, 16);
        let working = sha256_rounds(state, &words, 0);
        for i in 0..8 {
            state[i] = state[i].wrapping_add(working[i]);
        }
    }
    let mut out = [0u8; 32];
    for (i, word) in state.iter().enumerate() {
        out[i * 4..i * 4 + 4].copy_from_slice(&word.to_be_bytes());
    }
    out
}

const CS64_COEFFICIENTS: [(u32, u32); 14] = [
    (0xE82E91B1, 0xB32700D0),
    (0x44DE24C6, 0x88DFF51D),
    (0x3BEB65BC, 0x29514038),
    (0xC89C5933, 0xB328CBDF),
    (0x8D1EC211, 0xD405B4D5),
    (0x314EF5D5, 0x26E55F3C),
    (0xE92491B1, 0x607801C6),
    (0xF0A5B9D5, 0x82B2C1FB),
    (0x06064CF3, 0xFA51A3DA),
    (0xDA79FA60, 0x207CC464),
    (0xBED20560, 0x3C3C74F3),
    (0x89F9C9F8, 0xD2D14B61),
    (0x35FA38C6, 0xBB04A2C1),
    (0xCB49E3C6, 0xC5626167),
];

fn words_le4_even(data: &[u8]) -> Vec<u32> {
    let mut padded = data.to_vec();
    while padded.len() % 4 != 0 {
        padded.push(0);
    }
    let mut words: Vec<u32> = padded
        .chunks(4)
        .map(|c| u32::from_le_bytes([c[0], c[1], c[2], c[3]]))
        .collect();
    if words.len() % 2 == 1 {
        words.push(0);
    }
    words
}

fn cs64_digest(data: &[u8], digest: &[u8; 32]) -> [u8; 8] {
    let mut key_a = u32::from_le_bytes([digest[0], digest[1], digest[2], digest[3]]) | 1;
    let mut key_b = u32::from_le_bytes([digest[4], digest[5], digest[6], digest[7]]) | 1;
    let factors = [
        key_a.wrapping_mul(0x82893933),
        key_b.wrapping_mul(0x82893933),
    ];
    let mut terms: Vec<u32> = CS64_COEFFICIENTS
        .iter()
        .enumerate()
        .map(|(index, (coefficient, _))| coefficient.wrapping_mul(factors[index % 2]))
        .collect();
    let mut offsets: Vec<u32> = CS64_COEFFICIENTS.iter().map(|(_, offset)| *offset).collect();
    let mut prefixed = vec![0u8];
    prefixed.extend_from_slice(data);
    for (index, word) in words_le4_even(&prefixed).into_iter().enumerate() {
        let mut term = word.wrapping_mul(if index % 2 == 0 { key_a } else { key_b });
        let mut offset = rol16(word).wrapping_mul(if index % 2 == 0 { 0xEF0569FB } else { 0xC31713DB });
        if index == 0 {
            term = term.wrapping_add(0xF2F90B1A_u32.wrapping_mul(factors[0]));
            offset = offset.wrapping_add(0x0B1A0000);
        }
        terms.push(term);
        offsets.push(offset);
    }
    let mut swap_acc = 0u32;
    let mut swap_last = 0u32;
    let mut state = 0u32;
    let mut acc = 0u32;
    for index in (0..terms.len()).step_by(2) {
        let x = terms[index];
        let y = terms[index + 1];
        let t = rol16(offsets[index].wrapping_add(x));
        let q = t.wrapping_mul(0x76F50F34);
        swap_acc = swap_acc.wrapping_add(rol16(q).wrapping_mul(0xC3EFEA97).wrapping_add(q));
        let t = rol16(offsets[index + 1].wrapping_add(y));
        let q = t.wrapping_mul(0x1881CE3C);
        swap_last = rol16(q).wrapping_mul(0x35BD1EC9).wrapping_add(q);
        swap_acc = swap_acc.wrapping_add(swap_last);

        state = state.wrapping_mul(key_a).wrapping_add(x);
        state = rol16(state).wrapping_mul(0xCF98B111);
        state = rol16(state).wrapping_mul(0x87085B9F);
        state = rol16(state).wrapping_mul(0x12CEB96D);
        state = rol16(state).wrapping_mul(0x257E1D83);
        acc = acc.wrapping_add(state);
        let mut t = state.wrapping_mul(key_b).wrapping_add(y);
        t = rol16(t).wrapping_mul(0xA27416F5);
        t = rol16(t).wrapping_mul(0xD38396FF);
        state = rol16(rol16(t).wrapping_mul(0x7C932B89)).wrapping_mul(0xBFA49F69);
        acc = acc.wrapping_add(state);
    }
    let _ = (U32_MASK, &mut key_a, &mut key_b);
    let mut out = [0u8; 8];
    out[0..4].copy_from_slice(&(swap_last ^ state).to_le_bytes());
    out[4..8].copy_from_slice(&(swap_acc ^ acc).to_le_bytes());
    out
}

#[cfg(test)]
mod tests {
    use super::generate_sec_ms_gec_v2;

    #[test]
    fn gec_v2_matches_captured_edge_token() {
        assert_eq!(
            generate_sec_ms_gec_v2(1_791_888_000.0),
            "492D7694A183A45E-56E821F95D4579C5B7C7E33DC7303FF379EC36D510213555BBBB9EB17EF15876"
        );
    }

    #[test]
    #[ignore]
    fn synthesizes_neural_chinese_audio() {
        let audio = super::synthesize(
            "已抵达奥丽莎港。",
            "neural:zh-CN-XiaoxiaoNeural",
            1.0,
            crate::voice_fx::SpeakTone::Calm,
        )
        .expect("neural tts");
        assert!(audio.len() > 2000, "audio too small: {}", audio.len());
    }
}
