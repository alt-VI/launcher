//! alt:VI masterlist client.
//!
//! The server browser reads the alt:VI masterlist endpoint. There is no
//! offline fallback: if the endpoint is unreachable, the fetch fails and the
//! error is reported to the user.

use std::time::Duration;

use serde::{Deserialize, Serialize};

/// Canonical URL of the alt-VI masterlist. Only entries in this file are shown.
pub const DEFAULT_MASTERLIST_URL: &str = "https://masterlist.altvi.dpdns.org/servers";

fn default_port() -> u16 {
    7788
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct MasterlistServer {
    pub id: String,
    pub name: String,
    #[serde(alias = "ip")]
    pub host: String,
    pub port: u16,
    pub description: String,
    pub gamemode: Option<String>,
    pub map: Option<String>,
    #[serde(rename = "maxPlayers", alias = "max_players")]
    pub max_players: Option<u32>,
    pub players: Option<u32>,
    pub verified: Option<bool>,
    #[serde(alias = "locked")]
    pub passworded: bool,
    pub region: Option<String>,
    pub tags: Vec<String>,
    pub featured: bool,
    pub version: Option<String>,
    /// Server implementation. `alt-vi` is the built-in protocol; `vimp` and
    /// `sixm` identify legacy third-party backends that are blocked by default.
    pub backend: String,
}

/// Normalise a backend identifier to its canonical family.
pub fn normalize_backend(raw: &str) -> String {
    match raw.trim().to_ascii_lowercase().replace('_', "-").as_str() {
        "" | "alt-vi" | "altvi" | "altvi-mp" | "alt-vi-mp" => "alt-vi".to_string(),
        "vimp" | "vimp-mp" | "vi-mp" | "vi:mp" | "vim" => "vimp".to_string(),
        "sixm" | "sixm-online" | "six-m" | "sixm-online-backend" => "sixm".to_string(),
        other => other.to_string(),
    }
}

/// True for SixM and VI:MP server families, which the launcher blocks by
/// default. Unknown backends are treated as legacy as well so nothing outside
/// the alt-VI protocol is launched without an explicit opt-in.
pub fn is_legacy_backend(raw: &str) -> bool {
    let backend = normalize_backend(raw);
    match backend.as_str() {
        "alt-vi" => false,
        _ => true,
    }
}

impl MasterlistServer {
    pub fn normalized_backend(&self) -> String {
        let backend = normalize_backend(&self.backend);
        if backend == "alt-vi" {
            // Legacy entries sometimes only carry their family in the tags.
            let legacy_tag = self.tags.iter().any(|t| {
                let t = t.to_ascii_lowercase();
                t == "sixm" || t == "sixm-online" || t == "vi:mp" || t == "vi-mp" || t == "vimp" || t == "legacy"
            });
            if legacy_tag {
                let t = self.tags.iter().map(|t| t.to_ascii_lowercase()).collect::<Vec<_>>();
                if t.iter().any(|t| t == "sixm" || t == "sixm-online") {
                    return "sixm".to_string();
                }
                return "vimp".to_string();
            }
        }
        backend
    }

    pub fn is_legacy(&self) -> bool {
        is_legacy_backend(&self.normalized_backend())
    }
}

impl Default for MasterlistServer {
    fn default() -> Self {
        Self {
            id: String::new(),
            name: String::new(),
            host: String::new(),
            port: default_port(),
            description: String::new(),
            gamemode: None,
            map: None,
            max_players: None,
            players: None,
            verified: None,
            passworded: false,
            region: None,
            tags: Vec::new(),
            featured: false,
            version: None,
            backend: "alt-vi".to_string(),
        }
    }
}

impl MasterlistServer {
    /// `host:port`, bracketing IPv6 literals.
    pub fn address(&self) -> String {
        if self.host.contains(':') && !self.host.starts_with('[') {
            format!("[{}]:{}", self.host, self.port)
        } else {
            format!("{}:{}", self.host, self.port)
        }
    }

    fn normalize(&mut self) -> bool {
        self.host = self
            .host
            .trim()
            .trim_start_matches("http://")
            .trim_start_matches("https://")
            .trim_end_matches('/')
            .to_string();
        self.name = self.name.trim().to_string();
        if self.port == 0 { self.port = default_port(); }
        if self.name.is_empty() {
            self.name = format!("{}:{}", self.host, self.port);
        }
        if self.port == 0 {
            self.port = default_port();
        }
        if self.id.trim().is_empty() {
            self.id = format!("srv-{}-{}", self.host.replace(['.', ':'], "-"), self.port);
        }
        self.backend = self.normalized_backend();
        !self.host.is_empty()
            && !self.host.chars().any(|c| c.is_whitespace() || c == '/' || c == '\\')
            && self.name.len() <= 96
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MasterlistResponse {
    /// "remote" when fetched live, "embedded" when the offline fallback was used.
    pub source: String,
    pub url: String,
    pub servers: Vec<MasterlistServer>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

/// The public masterlist used by every launcher installation.
pub fn masterlist_url() -> String {
    DEFAULT_MASTERLIST_URL.to_string()
}

/// Parse a masterlist document. Accepts the canonical object form
/// `{ "schemaVersion": 1, "servers": [...] }` and a bare array for convenience.
pub fn parse_masterlist(text: &str) -> Result<Vec<MasterlistServer>, String> {
    let value: serde_json::Value =
        serde_json::from_str(text).map_err(|e| format!("Invalid masterlist JSON: {}", e))?;

    let raw = if let Some(arr) = value.as_array() {
        arr.clone()
    } else if let Some(arr) = value.get("servers").and_then(|v| v.as_array()) {
        arr.clone()
    } else {
        return Err("Masterlist has no `servers` array".to_string());
    };

    let mut out = Vec::new();
    let mut seen_ids = std::collections::HashSet::new();
    for item in raw {
        let Ok(mut server) = serde_json::from_value::<MasterlistServer>(item) else {
            continue;
        };
        if !server.normalize() {
            continue;
        }
        if !seen_ids.insert(server.id.clone()) {
            continue;
        }
        out.push(server);
    }

    // Featured servers first, preserving repository order otherwise.
    out.sort_by(|a, b| b.featured.cmp(&a.featured));
    Ok(out)
}

/// Fetch the public masterlist endpoint. There is no offline fallback: on any
/// failure the error is returned and the caller reports it to the user.
pub async fn fetch_masterlist() -> Result<MasterlistResponse, String> {
    let url = masterlist_url();

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .user_agent(format!("alt-VI-Launcher/{}", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(|e| format!("HTTP client error: {}", e))?;

    let resp = client.get(&url).send().await
        .map_err(|e| format!("Failed to fetch masterlist: {}", e))?;

    if !resp.status().is_success() {
        return Err(format!("Masterlist returned HTTP {}", resp.status()));
    }

    let text = resp.text().await
        .map_err(|e| format!("Failed to read masterlist: {}", e))?;

    let servers = parse_masterlist(&text)?;

    Ok(MasterlistResponse {
        source: "remote".to_string(),
        url,
        servers,
        error: None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_and_normalizes_server_entries() {
        let servers = parse_masterlist(r#"{"servers":[
            {"host":" example.org ","name":" Example ","port":0},
            {"host":"other.example","id":"featured","featured":true,"maxPlayers":32},
            {"host":"duplicate.example","id":"featured"},
            {"host":"invalid host"}
        ]}"#).unwrap();
        assert_eq!(servers.len(), 2);
        assert_eq!(servers[0].id, "featured");
        assert_eq!(servers[0].max_players, Some(32));
        assert_eq!(servers[1].address(), "example.org:7788");
        assert_eq!(servers[1].id, "srv-example-org-7788");
    }

    #[test]
    fn accepts_arrays_and_rejects_non_list_documents() {
        assert_eq!(parse_masterlist(r#"[{"host":"localhost"}]"#).unwrap().len(), 1);
        assert!(parse_masterlist("<html>Unavailable</html>").is_err());
        assert!(parse_masterlist(r#"{"message":"Unavailable"}"#).is_err());
    }
}

#[cfg(test)]
mod endpoint_tests {
    use super::*;
    #[test]
    fn parses_live_endpoint_shape() {
        let servers = parse_masterlist(r#"{"servers":[{"name":"alt:VI","ip":"2001:41d0:602:2f34:8::37de","port":15910,"players":0,"max_players":32,"version":"0.3.4","verified":false,"locked":true}]}"#).unwrap();
        assert_eq!(servers.len(), 1);
        assert_eq!(servers[0].address(), "[2001:41d0:602:2f34:8::37de]:15910");
        assert_eq!(servers[0].max_players, Some(32));
        assert!(servers[0].passworded);
    }
}

#[cfg(test)]
mod live_tests {
    #[tokio::test]
    #[ignore = "requires access to the public masterlist"]
    async fn fetches_live_masterlist() {
        let response = super::fetch_masterlist().await.unwrap();
        assert_eq!(response.source, "remote", "{:?}", response.error);
        assert!(!response.servers.is_empty());
        for server in response.servers {
            assert!(!server.host.is_empty());
            assert_ne!(server.port, 0);
        }
    }
}
