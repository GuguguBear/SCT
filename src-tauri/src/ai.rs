use crate::settings::{AiMode, Settings};
use crate::snapshot::{compact_summary, Snapshot};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct ChatMessage {
    pub role: String,
    pub content: String,
}

#[derive(Clone, Debug, Serialize)]
pub struct ChatResult {
    pub reply: String,
    pub spoken: String,
    pub pending_action: Option<PendingAction>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct PendingAction {
    pub action_name: String,
    pub hold_ms: Option<u32>,
    pub reason: String,
}

pub async fn chat(
    settings: &Settings,
    snapshot: &Snapshot,
    history: Vec<ChatMessage>,
    user_text: String,
) -> Result<ChatResult, String> {
    let allow_telemetry = match settings.ai_mode {
        AiMode::Local => true,
        AiMode::Cloud => settings.share_telemetry_with_cloud,
    };

    let (base, key, model) = match settings.ai_mode {
        AiMode::Local => (
            settings.local_base_url.trim_end_matches('/').to_string(),
            None,
            settings.local_model.clone(),
        ),
        AiMode::Cloud => {
            if settings.cloud_api_key.trim().is_empty() {
                return Err("err.needCloudKey".into());
            }
            (
                settings.cloud_base_url.trim_end_matches('/').to_string(),
                Some(settings.cloud_api_key.clone()),
                settings.cloud_model.clone(),
            )
        }
    };

    let mut messages = vec![json!({
        "role": "system",
        "content": system_prompt(allow_telemetry, snapshot, &settings.ui_language)
    })];
    for item in history {
        messages.push(json!({"role": item.role, "content": item.content}));
    }
    messages.push(json!({"role": "user", "content": user_text}));

    let client = reqwest::Client::new();
    let mut pending = None;

    for _ in 0..6 {
        let mut body = json!({
            "model": model,
            "messages": messages,
            "temperature": 0.3,
            "tools": tools(),
            "tool_choice": "auto"
        });
        if settings.ai_mode == AiMode::Local {
            body["tool_choice"] = json!("auto");
        }

        let mut req = client
            .post(format!("{base}/chat/completions"))
            .json(&body);
        if let Some(key) = &key {
            req = req.bearer_auth(key);
        }
        let response = req
            .send()
            .await
            .map_err(|e| format!("err.aiConnect|{e}"))?;
        let status = response.status();
        let payload: Value = response
            .json()
            .await
            .map_err(|e| format!("err.aiParse|{e}"))?;
        if !status.is_success() {
            return Err(format!("err.aiStatus|{status}|{payload}"));
        }

        let choice = payload["choices"]
            .get(0)
            .cloned()
            .ok_or_else(|| "err.aiEmpty".to_string())?;
        let message = choice["message"].clone();
        let tool_calls = message["tool_calls"].as_array().cloned().unwrap_or_default();
        if tool_calls.is_empty() {
            let reply = message["content"].as_str().unwrap_or("").trim().to_string();
            if reply.is_empty() {
                return Ok(ChatResult {
                    reply: "err.aiNoReply".into(),
                    spoken: String::new(),
                    pending_action: pending,
                });
            }
            let (reply, spoken) = split_spoken_reply(&reply);
            return Ok(ChatResult {
                reply,
                spoken,
                pending_action: pending,
            });
        }

        messages.push(message);
        for call in tool_calls {
            let id = call["id"].as_str().unwrap_or("tool").to_string();
            let name = call["function"]["name"].as_str().unwrap_or("");
            let args: Value = serde_json::from_str(call["function"]["arguments"].as_str().unwrap_or("{}"))
                .unwrap_or(json!({}));
            let result = run_tool(name, &args, snapshot, allow_telemetry, &settings.ui_language, &mut pending);
            messages.push(json!({
                "role": "tool",
                "tool_call_id": id,
                "content": result
            }));
        }
    }

    Ok(ChatResult {
        reply: "err.aiTools".into(),
        spoken: String::new(),
        pending_action: pending,
    })
}

fn system_prompt(allow_telemetry: bool, snapshot: &Snapshot, lang: &str) -> String {
    let language = match lang {
        "zh-TW" => "Traditional Chinese",
        "zh-CN" => "Simplified Chinese",
        "de" => "German",
        "ko" => "Korean",
        "ja" => "Japanese",
        "ru" => "Russian",
        _ => "English",
    };
    let telemetry = if allow_telemetry {
        format!(
            "Current telemetry summary:\n{}",
            compact_summary(snapshot, lang)
        )
    } else {
        "The player has not allowed telemetry to be sent to cloud AI. Do not guess live data. Suggest a local model or turning on sharing.".into()
    };
    format!(
        "You are the cockpit assistant of SCT (StarCitizenTools). Reply in {language}. \
SCT is unofficial and not affiliated with RSI/CIG. \
You may explain current status, contracts, and ship readings. \
Do not automate gameplay. Any game action must be explicitly confirmed by the player. \
If the player asks to perform an action, call propose_game_action and do not claim it already happened. \
Write the on-screen answer in plain text. Do not use Markdown, asterisks, headings, or decorative symbols. \
After the on-screen answer, add a final line that starts with [[speak]] and then one or two short spoken sentences with only the key point. \
The spoken line must sound natural when read aloud. Do not read lists, labels, or the full on-screen text. \
{telemetry}"
    )
}

fn tools() -> Value {
    json!([
        {
            "type": "function",
            "function": {
                "name": "get_connection_status",
                "description": "读取 SCT 与游戏的连接状态",
                "parameters": {"type": "object", "properties": {}}
            }
        },
        {
            "type": "function",
            "function": {
                "name": "get_telemetry_snapshot",
                "description": "读取当前遥测摘要。云端模式下需要玩家允许共享。",
                "parameters": {"type": "object", "properties": {}}
            }
        },
        {
            "type": "function",
            "function": {
                "name": "list_triggerable_actions",
                "description": "列出当前可触发的非战斗游戏动作",
                "parameters": {"type": "object", "properties": {}}
            }
        },
        {
            "type": "function",
            "function": {
                "name": "propose_game_action",
                "description": "提议一个游戏动作，等待玩家确认。不会立即执行。",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "action_name": {"type": "string"},
                        "hold_ms": {"type": "integer"},
                        "reason": {"type": "string"}
                    },
                    "required": ["action_name", "reason"]
                }
            }
        }
    ])
}

fn run_tool(
    name: &str,
    args: &Value,
    snapshot: &Snapshot,
    allow_telemetry: bool,
    lang: &str,
    pending: &mut Option<PendingAction>,
) -> String {
    match name {
        "get_connection_status" => json!({
            "status": snapshot.status,
            "demo": snapshot.demo,
            "game_state": snapshot.game_state,
            "last_error": snapshot.last_error
        })
        .to_string(),
        "get_telemetry_snapshot" => {
            if allow_telemetry {
                compact_summary(snapshot, lang)
            } else {
                "玩家未允许向云端共享遥测。".into()
            }
        }
        "list_triggerable_actions" => serde_json::to_string(&snapshot.actions).unwrap_or_else(|_| "[]".into()),
        "propose_game_action" => {
            let action_name = args["action_name"].as_str().unwrap_or("").to_string();
            if action_name.is_empty() {
                return "缺少 action_name。".into();
            }
            let known = snapshot.actions.iter().any(|a| a.action_name == action_name);
            if !known {
                return format!("动作 {action_name} 当前不可用。");
            }
            let hold_ms = args["hold_ms"].as_u64().map(|v| v as u32);
            let reason = args["reason"].as_str().unwrap_or("玩家请求").to_string();
            *pending = Some(PendingAction {
                action_name: action_name.clone(),
                hold_ms,
                reason: reason.clone(),
            });
            format!("已提议动作 {action_name}，等待玩家确认。原因：{reason}")
        }
        _ => format!("未知工具 {name}"),
    }
}

fn split_spoken_reply(raw: &str) -> (String, String) {
    let marker = "[[speak]]";
    let (display, spoken) = if let Some(index) = raw.rfind(marker) {
        (
            raw[..index].trim().to_string(),
            raw[index + marker.len()..].trim().to_string(),
        )
    } else {
        (raw.trim().to_string(), String::new())
    };
    let reply = clean_speech_text(&display);
    let spoken = if spoken.is_empty() {
        shorten_for_speech(&reply)
    } else {
        clean_speech_text(&spoken)
    };
    (reply, spoken)
}

fn clean_speech_text(text: &str) -> String {
    let mut out = String::new();
    for line in text.lines() {
        let mut line = line.trim().to_string();
        while line.starts_with('#') {
            line = line.trim_start_matches('#').trim().to_string();
        }
        line = line.replace("**", "").replace("__", "").replace('`', "");
        if let Some(rest) = line.strip_prefix("- ") {
            line = rest.to_string();
        }
        if !line.is_empty() {
            if !out.is_empty() {
                out.push('\n');
            }
            out.push_str(&line);
        }
    }
    out
}

fn shorten_for_speech(text: &str) -> String {
    let flat = text.replace('\n', " ");
    let mut sentences = Vec::new();
    let mut current = String::new();
    for ch in flat.chars() {
        current.push(ch);
        if matches!(ch, '。' | '！' | '？' | '.' | '!' | '?') {
            let piece = current.trim().to_string();
            if !piece.is_empty() {
                sentences.push(piece);
            }
            current.clear();
            if sentences.len() >= 2 {
                break;
            }
        }
    }
    if sentences.is_empty() {
        flat.chars().take(80).collect()
    } else {
        sentences.join("")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn spoken_line_keeps_only_the_key_point() {
        let (reply, spoken) = split_spoken_reply(
            "**先说结论**\n护盾是关着的。\n[[speak]]护盾现在是关闭的。",
        );
        assert_eq!(reply, "先说结论\n护盾是关着的。");
        assert_eq!(spoken, "护盾现在是关闭的。");
    }

    #[test]
    fn missing_spoken_line_falls_back_to_a_short_summary() {
        let (reply, spoken) = split_spoken_reply("**结论**\n氢燃料还剩 62%。量子燃料充足。建议先补给。");
        assert!(!reply.contains('*'));
        assert!(spoken.contains("氢燃料还剩 62%"));
        assert!(!spoken.contains("建议先补给"));
    }
}
