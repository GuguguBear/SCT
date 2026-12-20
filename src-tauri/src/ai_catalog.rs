use serde::Serialize;
use serde_json::Value;

#[derive(Clone, Debug, Serialize)]
pub struct AiProvider {
    pub id: String,
    pub name: String,
    pub base_url: String,
    pub needs_key: bool,
    pub local: bool,
}

#[derive(Clone, Debug, Serialize)]
pub struct AiModelList {
    pub provider: String,
    pub base_url: String,
    pub models: Vec<String>,
    pub source: String,
    pub message: String,
}

pub fn providers() -> Vec<AiProvider> {
    vec![
        provider("openai", "OpenAI", "https://api.openai.com/v1", true, false),
        provider("anthropic", "Anthropic", "https://api.anthropic.com/v1", true, false),
        provider("gemini", "Google Gemini", "https://generativelanguage.googleapis.com/v1beta/openai", true, false),
        provider("deepseek", "DeepSeek", "https://api.deepseek.com/v1", true, false),
        provider("moonshot", "月之暗面 Kimi", "https://api.moonshot.cn/v1", true, false),
        provider("qwen", "通义千问", "https://dashscope.aliyuncs.com/compatible-mode/v1", true, false),
        provider("zhipu", "智谱 GLM", "https://open.bigmodel.cn/api/paas/v4", true, false),
        provider("siliconflow", "硅基流动", "https://api.siliconflow.cn/v1", true, false),
        provider("doubao", "豆包 / 火山方舟", "https://ark.cn-beijing.volces.com/api/v3", true, false),
        provider("hunyuan", "腾讯混元", "https://api.hunyuan.cloud.tencent.com/v1", true, false),
        provider("yi", "零一万物", "https://api.lingyiwanwu.com/v1", true, false),
        provider("baichuan", "百川", "https://api.baichuan-ai.com/v1", true, false),
        provider("stepfun", "阶跃星辰", "https://api.stepfun.com/v1", true, false),
        provider("minimax", "MiniMax", "https://api.minimax.chat/v1", true, false),
        provider("baidu", "文心一言", "https://qianfan.baidubce.com/v2", true, false),
        provider("xai", "xAI", "https://api.x.ai/v1", true, false),
        provider("mistral", "Mistral", "https://api.mistral.ai/v1", true, false),
        provider("groq", "Groq", "https://api.groq.com/openai/v1", true, false),
        provider("together", "Together AI", "https://api.together.xyz/v1", true, false),
        provider("fireworks", "Fireworks", "https://api.fireworks.ai/inference/v1", true, false),
        provider("openrouter", "OpenRouter", "https://openrouter.ai/api/v1", true, false),
        provider("perplexity", "Perplexity", "https://api.perplexity.ai", true, false),
        provider("nvidia", "NVIDIA NIM", "https://integrate.api.nvidia.com/v1", true, false),
        provider("ollama", "Ollama 本地", "http://127.0.0.1:11434/v1", false, true),
        provider("lmstudio", "LM Studio 本地", "http://127.0.0.1:1234/v1", false, true),
        provider("custom", "自定义兼容接口", "", false, false),
    ]
}

pub fn provider_by_id(id: &str) -> Option<AiProvider> {
    providers().into_iter().find(|item| item.id == id)
}

pub fn detect_provider(base_url: &str) -> String {
    let url = base_url.trim_end_matches('/').to_ascii_lowercase();
    providers()
        .into_iter()
        .find(|item| !item.base_url.is_empty() && url.starts_with(&item.base_url.to_ascii_lowercase()))
        .map(|item| item.id)
        .unwrap_or_else(|| "custom".into())
}

pub async fn list_models(
    provider_id: &str,
    base_url: &str,
    api_key: Option<&str>,
) -> AiModelList {
    let provider = provider_by_id(provider_id);
    let resolved = if !base_url.trim().is_empty() {
        base_url.trim().trim_end_matches('/').to_string()
    } else {
        provider
            .as_ref()
            .map(|item| item.base_url.clone())
            .unwrap_or_default()
    };
    if resolved.is_empty() {
        return AiModelList {
            provider: provider_id.into(),
            base_url: resolved,
            models: fallback_models(provider_id),
            source: "fallback".into(),
            message: "请先填写接口地址。".into(),
        };
    }

    match fetch_models(&resolved, api_key).await {
        Ok(models) if !models.is_empty() => AiModelList {
            provider: provider_id.into(),
            base_url: resolved,
            models,
            source: "live".into(),
            message: "已从厂家拉取最新模型。".into(),
        },
        Ok(_) => AiModelList {
            provider: provider_id.into(),
            base_url: resolved,
            models: fallback_models(provider_id),
            source: "fallback".into(),
            message: "厂家没有返回模型，已显示备用列表。".into(),
        },
        Err(err) => AiModelList {
            provider: provider_id.into(),
            base_url: resolved,
            models: fallback_models(provider_id),
            source: "fallback".into(),
            message: format!("实时列表暂不可用，已显示备用模型。{err}"),
        },
    }
}

async fn fetch_models(base_url: &str, api_key: Option<&str>) -> Result<Vec<String>, String> {
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(12))
        .build()
        .map_err(|e| e.to_string())?;
    let mut req = client.get(format!("{base_url}/models"));
    if let Some(key) = api_key.filter(|value| !value.trim().is_empty()) {
        req = req.bearer_auth(key);
    }
    let response = req.send().await.map_err(|e| e.to_string())?;
    let status = response.status();
    let payload: Value = response.json().await.map_err(|e| e.to_string())?;
    if !status.is_success() {
        return Err(format!("HTTP {status}"));
    }
    let mut models = extract_models(&payload);
    models.sort();
    models.dedup();
    Ok(models)
}

fn extract_models(payload: &Value) -> Vec<String> {
    let mut models = Vec::new();
    if let Some(items) = payload.get("data").and_then(Value::as_array) {
        for item in items {
            if let Some(id) = item.get("id").and_then(Value::as_str) {
                models.push(id.to_string());
            }
        }
    }
    if let Some(items) = payload.get("models").and_then(Value::as_array) {
        for item in items {
            if let Some(id) = item
                .get("id")
                .or_else(|| item.get("name"))
                .or_else(|| item.get("model"))
                .and_then(Value::as_str)
            {
                models.push(id.to_string());
            }
        }
    }
    models
}

fn fallback_models(provider_id: &str) -> Vec<String> {
    let list: &[&str] = match provider_id {
        "openai" => &["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini", "gpt-4.1", "o4-mini"],
        "anthropic" => &["claude-3-5-sonnet-latest", "claude-3-5-haiku-latest", "claude-sonnet-4-0"],
        "gemini" => &["gemini-2.0-flash", "gemini-2.5-flash", "gemini-2.5-pro"],
        "deepseek" => &["deepseek-chat", "deepseek-reasoner"],
        "moonshot" => &["moonshot-v1-8k", "moonshot-v1-32k", "kimi-k2-0711-preview"],
        "qwen" => &["qwen-plus", "qwen-turbo", "qwen-max", "qwen-long"],
        "zhipu" => &["glm-4-flash", "glm-4-plus", "glm-4-air"],
        "siliconflow" => &["deepseek-ai/DeepSeek-V3", "Qwen/Qwen2.5-72B-Instruct"],
        "doubao" => &["doubao-pro-32k", "doubao-lite-32k"],
        "hunyuan" => &["hunyuan-turbos-latest", "hunyuan-lite"],
        "xai" => &["grok-3", "grok-3-mini", "grok-2"],
        "mistral" => &["mistral-small-latest", "mistral-large-latest"],
        "groq" => &["llama-3.3-70b-versatile", "llama-3.1-8b-instant"],
        "openrouter" => &["openai/gpt-4o-mini", "anthropic/claude-3.5-sonnet", "google/gemini-2.0-flash-001"],
        "ollama" => &["llama3.2", "qwen2.5", "deepseek-r1"],
        "lmstudio" => &["local-model"],
        _ => &[],
    };
    list.iter().map(|item| (*item).to_string()).collect()
}

fn provider(id: &str, name: &str, base_url: &str, needs_key: bool, local: bool) -> AiProvider {
    AiProvider {
        id: id.into(),
        name: name.into(),
        base_url: base_url.into(),
        needs_key,
        local,
    }
}
