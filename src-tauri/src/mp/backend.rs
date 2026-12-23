//! Unified multiplayer backend abstraction
//!
//! This module defines the common interface that all multiplayer backends
//! (VI:MP, SixM, alt:VI native) must implement. The launcher uses this
//! abstraction to provide a unified server browser, session management,
//! and connection flow regardless of the underlying protocol.

use std::collections::HashMap;
use std::path::PathBuf;

use anyhow::Result;
use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use tokio::sync::{mpsc, broadcast};

use crate::mp::types::{*, EntityUpdate};

/// Multiplayer backend type identifier
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum BackendType {
    /// alt:VI native protocol (preferred)
    AltVi,
    /// VI:MP compatibility mode
    Vimp,
    /// SixM Online compatibility mode
    SixM,
}

impl BackendType {
    pub fn as_str(&self) -> &'static str {
        match self {
            BackendType::AltVi => "alt-vi",
            BackendType::Vimp => "vimp",
            BackendType::SixM => "sixm",
        }
    }

    pub fn display_name(&self) -> &'static str {
        match self {
            BackendType::AltVi => "alt:VI",
            BackendType::Vimp => "alt:VI",
            BackendType::SixM => "SixM Online",
        }
    }
}

/// Server entry in the unified browser
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UnifiedServer {
    pub id: String,
    pub name: String,
    pub host: String,
    pub port: u16,
    pub players: u32,
    pub max_players: u32,
    pub gamemode: String,
    pub map: String,
    pub region: Option<String>,
    pub tags: Vec<String>,
    pub featured: bool,
    pub version: String,
    pub passworded: bool,
    pub backend: BackendType,
    /// Native server ID from the backend's masterlist
    pub native_id: String,
    /// Whether this is an official alt:VI server (always allowed)
    pub official: bool,
}

impl UnifiedServer {
    pub fn address(&self) -> String {
        if self.host.contains(':') && !self.host.starts_with('[') {
            format!("[{}]:{}", self.host, self.port)
        } else {
            format!("{}:{}", self.host, self.port)
        }
    }

    pub fn is_legacy(&self) -> bool {
        matches!(self.backend, BackendType::Vimp | BackendType::SixM)
    }
}

/// Session state for active multiplayer connection
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MPSession {
    pub server: UnifiedServer,
    pub username: String,
    pub character: String,
    pub outfit: String,
    pub connected_at: chrono::DateTime<chrono::Utc>,
    pub backend: BackendType,
    /// Backend-specific session data (opaque to launcher)
    pub backend_data: serde_json::Value,
}

/// Events emitted by multiplayer backends
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum MPEvent {
    Connected { session: MPSession },
    Disconnected { reason: Option<String> },
    PlayerJoined { player: Player },
    PlayerLeft { player_id: u32 },
    ChatMessage { message: ChatMessage },
    VoiceData { from: u32, data: Vec<u8> },
    EntitySync { update: EntityUpdate },
    ServerInfo { server: UnifiedServer },
    Error { message: String },
}

/// Connection parameters passed to backend
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConnectParams {
    pub server: UnifiedServer,
    pub username: String,
    pub character: String,
    pub outfit: String,
    pub password: Option<String>,
    pub profile_id: Option<String>,
}

/// Server browser filters
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ServerFilter {
    pub query: String,
    pub backend: Option<BackendType>,
    pub region: Option<String>,
    pub gamemode: Option<String>,
    pub show_passworded: bool,
    pub show_full: bool,
    pub show_legacy: bool,
}

impl Default for ServerFilter {
    fn default() -> Self {
        Self {
            query: String::new(),
            backend: None,
            region: None,
            gamemode: None,
            show_passworded: true,
            show_full: true,
            show_legacy: false,
        }
    }
}

/// Multiplayer backend trait - all backends must implement this
#[async_trait]
pub trait MultiplayerBackend: Send + Sync {
    /// Backend type identifier
    fn backend_type(&self) -> BackendType;

    /// Human-readable name for UI
    fn display_name(&self) -> &'static str;

    /// Check if backend is available (runtime files present)
    async fn is_available(&self) -> bool;

    /// Initialize backend (load resources, verify installation)
    async fn initialize(&mut self) -> Result<()>;

    /// Fetch server list from backend's masterlist
    async fn fetch_servers(&mut self) -> Result<Vec<UnifiedServer>>;

    /// Get cached server list
    fn get_cached_servers(&self) -> Vec<UnifiedServer>;

    /// Get detailed server info
    async fn fetch_server_info(&mut self, server_id: &str) -> Result<UnifiedServer>;

    /// Connect to a server with given parameters
    async fn connect(&mut self, params: ConnectParams) -> Result<MPSession>;

    /// Disconnect from current session
    async fn disconnect(&mut self) -> Result<()>;

    /// Get current active session
    fn get_session(&self) -> Option<MPSession>;

    /// Send chat message
    fn send_chat(&self, message: &str, channel: &ChatChannel);

    /// Send voice data
    fn send_voice(&self, data: Vec<u8>);

    /// Get event receiver for backend events
    fn event_receiver(&self) -> broadcast::Receiver<MPEvent>;

    /// Get backend-specific settings schema for UI
    fn settings_schema(&self) -> serde_json::Value {
        serde_json::json!({})
    }

    /// Apply backend-specific settings
    fn apply_settings(&mut self, _settings: serde_json::Value) -> Result<()> {
        Ok(())
    }
}

/// Backend registry - manages all available multiplayer backends
pub struct BackendRegistry {
    backends: HashMap<BackendType, Box<dyn MultiplayerBackend>>,
    event_tx: broadcast::Sender<MPEvent>,
}

impl BackendRegistry {
    pub fn new(event_tx: broadcast::Sender<MPEvent>) -> Self {
        Self {
            backends: HashMap::new(),
            event_tx,
        }
    }

    /// Register a backend implementation
    pub fn register(&mut self, backend: Box<dyn MultiplayerBackend>) {
        let bt = backend.backend_type();
        self.backends.insert(bt, backend);
    }

    /// Get a backend by type
    pub fn get(&self, backend_type: BackendType) -> Option<&dyn MultiplayerBackend> {
        self.backends.get(&backend_type).map(|b| b.as_ref())
    }

    /// Get mutable backend reference
    pub fn get_mut(&mut self, backend_type: BackendType) -> Option<&mut (dyn MultiplayerBackend + '_)> {
        self.backends.get_mut(&backend_type).map(|b| b.as_mut() as &mut (dyn MultiplayerBackend + '_))
    }

    /// Get all registered backends
    pub fn all(&self) -> Vec<&dyn MultiplayerBackend> {
        self.backends.values().map(|b| b.as_ref()).collect()
    }

    /// Get all registered backend types
    pub fn backend_types(&self) -> Vec<BackendType> {
        self.backends.keys().copied().collect()
    }

    /// Initialize all backends
    pub async fn initialize_all(&mut self) -> Result<()> {
        for backend in self.backends.values_mut() {
            if let Err(e) = backend.initialize().await {
                tracing::warn!("Backend {} initialization failed: {}", backend.display_name(), e);
            }
        }
        Ok(())
    }

    /// Fetch servers from all backends and merge into unified list
    pub async fn fetch_all_servers(&mut self) -> Result<Vec<UnifiedServer>> {
        let mut all_servers = Vec::new();
        
        for backend in self.backends.values_mut() {
            if backend.is_available().await {
                match backend.fetch_servers().await {
                    Ok(servers) => all_servers.extend(servers),
                    Err(e) => tracing::warn!("Failed to fetch servers from {}: {}", backend.display_name(), e),
                }
            }
        }

        // Sort: official alt:VI servers first, then featured, then by player count
        all_servers.sort_by(|a, b| {
            // Official alt:VI servers always first
            if a.official != b.official {
                return b.official.cmp(&a.official);
            }
            // Featured servers next
            if a.featured != b.featured {
                return b.featured.cmp(&a.featured);
            }
            // Then by player count (descending)
            b.players.cmp(&a.players)
        });

        Ok(all_servers)
    }

    /// Filter servers based on criteria
    pub fn filter_servers(&self, servers: &[UnifiedServer], filter: &ServerFilter) -> Vec<UnifiedServer> {
        servers.iter().filter(|s| {
            // Backend filter
            if let Some(backend) = filter.backend {
                if s.backend != backend {
                    return false;
                }
            }
            // Legacy filter
            if !filter.show_legacy && s.is_legacy() {
                return false;
            }
            // Passworded filter
            if !filter.show_passworded && s.passworded {
                return false;
            }
            // Full filter
            if !filter.show_full && s.players >= s.max_players {
                return false;
            }
            // Query filter
            if !filter.query.is_empty() {
                let q = filter.query.to_lowercase();
                if !s.name.to_lowercase().contains(&q)
                    && !s.host.to_lowercase().contains(&q)
                    && !s.gamemode.to_lowercase().contains(&q)
                    && !s.map.to_lowercase().contains(&q)
                    && !s.tags.iter().any(|t| t.to_lowercase().contains(&q)) {
                    return false;
                }
            }
            // Region filter
            if let Some(region) = &filter.region {
                if s.region.as_ref() != Some(region) {
                    return false;
                }
            }
            // Gamemode filter
            if let Some(gamemode) = &filter.gamemode {
                if s.gamemode != *gamemode {
                    return false;
                }
            }
            true
        }).cloned().collect()
    }
}

/// Default alt:VI native backend implementation
/// This is the preferred protocol for alt:VI servers
pub mod altvi {
    use super::*;
    use crate::mp::vimp::VimpClient;
    use crate::mp::sixm::SixMClient;

    /// AltViBackend wraps both VI:MP and SixM clients under the alt:VI protocol
    /// It presents a unified interface while delegating to the appropriate backend
    pub struct AltViBackend {
        vimp_client: Option<VimpClient>,
        sixm_client: Option<SixMClient>,
        servers: Vec<UnifiedServer>,
        session: Option<MPSession>,
        event_tx: broadcast::Sender<MPEvent>,
        initialized: bool,
    }

    impl AltViBackend {
        pub fn new(event_tx: broadcast::Sender<MPEvent>) -> Self {
            Self {
                vimp_client: None,
                sixm_client: None,
                servers: Vec::new(),
                session: None,
                event_tx,
                initialized: false,
            }
        }

        async fn ensure_vimp(&mut self) -> Result<&mut VimpClient> {
            if self.vimp_client.is_none() {
                let (tx, _rx) = mpsc::unbounded_channel();
                self.vimp_client = Some(VimpClient::new(tx));
            }
            Ok(self.vimp_client.as_mut().unwrap())
        }

        async fn ensure_sixm(&mut self) -> Result<&mut SixMClient> {
            if self.sixm_client.is_none() {
                let (tx, _rx) = mpsc::unbounded_channel();
                self.sixm_client = Some(SixMClient::new(tx));
            }
            Ok(self.sixm_client.as_mut().unwrap())
        }
    }

    #[async_trait]
    impl MultiplayerBackend for AltViBackend {
        fn backend_type(&self) -> BackendType {
            BackendType::AltVi
        }

        fn display_name(&self) -> &'static str {
            "alt:VI"
        }

        async fn is_available(&self) -> bool {
            // alt:VI backend is always available if either VI:MP or SixM is available
            self.vimp_client.is_some() || self.sixm_client.is_some()
        }

        async fn initialize(&mut self) -> Result<()> {
            if self.initialized {
                return Ok(());
            }
            
            // Initialize VI:MP client
            let _ = self.ensure_vimp().await;
            // VI:MP client doesn't need explicit init
            
            // Initialize SixM client
            let _ = self.ensure_sixm().await;
            // SixM client doesn't need explicit init
            
            // Event forwarding would be set up here in a full implementation
            // Note: We can't easily forward events without access to the client's event receiver
            // In a full implementation, we'd need to restructure the client to expose events
            
            self.initialized = true;
            Ok(())
        }

        async fn fetch_servers(&mut self) -> Result<Vec<UnifiedServer>> {
            let mut all = Vec::new();

            // Fetch VI:MP servers (alt:VI protocol)
            if let Ok(vimp) = self.ensure_vimp().await {
                match vimp.fetch_server_list().await {
                    Ok(servers) => {
                        for s in servers {
                            all.push(UnifiedServer {
                                id: format!("vimp-{}", s.id),
                                name: s.name,
                                host: s.host,
                                port: s.port,
                                players: s.players,
                                max_players: s.max_players,
                                gamemode: s.gamemode,
                                map: s.map,
                                region: None,
                                tags: s.tags,
                                featured: s.featured,
                                version: s.version,
                                passworded: s.passworded,
                                backend: BackendType::AltVi,
                                native_id: s.id,
                                official: true, // VI:MP servers on alt:VI masterlist are official
                            });
                        }
                    }
                    Err(e) => tracing::warn!("Failed to fetch VI:MP servers: {}", e),
                }
            }

            // Fetch SixM servers
            if let Ok(sixm) = self.ensure_sixm().await {
                match sixm.fetch_server_list().await {
                    Ok(servers) => {
                        for s in servers {
                            all.push(UnifiedServer {
                                id: format!("sixm-{}", s.id),
                                name: s.name,
                                host: s.host,
                                port: s.port,
                                players: s.players,
                                max_players: s.max_players,
                                gamemode: s.gamemode,
                                map: s.map,
                                region: Some(s.region),
                                tags: s.tags,
                                featured: s.featured,
                                version: s.version,
                                passworded: s.passworded,
                                backend: BackendType::AltVi,
                                native_id: s.id,
                                official: true, // SixM servers on alt:VI masterlist are official
                            });
                        }
                    }
                    Err(e) => tracing::warn!("Failed to fetch SixM servers: {}", e),
                }
            }

            // Sort: official first, then featured, then by player count
            all.sort_by(|a, b| {
                if a.official != b.official {
                    return b.official.cmp(&a.official);
                }
                if a.featured != b.featured {
                    return b.featured.cmp(&a.featured);
                }
                b.players.cmp(&a.players)
            });

            self.servers = all.clone();
            Ok(all)
        }

        fn get_cached_servers(&self) -> Vec<UnifiedServer> {
            self.servers.clone()
        }

        async fn fetch_server_info(&mut self, server_id: &str) -> Result<UnifiedServer> {
            // Determine backend from prefix
            if server_id.starts_with("vimp-") {
                let native_id = &server_id[5..];
                if let Ok(vimp) = self.ensure_vimp().await {
                    let info = vimp.fetch_server_info(native_id).await?;
                    return Ok(UnifiedServer {
                        id: format!("vimp-{}", info.id),
                        name: info.name,
                        host: info.server.host,
                        port: info.server.port,
                        players: info.server.players,
                        max_players: info.server.max_players,
                        gamemode: info.server.gamemode,
                        map: info.server.map,
                        region: None,
                        tags: info.server.tags,
                        featured: info.server.featured,
                        version: info.server.version,
                        passworded: info.server.passworded,
                        backend: BackendType::AltVi,
                        native_id: info.id,
                        official: true,
                    });
                }
            } else if server_id.starts_with("sixm-") {
                let native_id = &server_id[5..];
                if let Ok(sixm) = self.ensure_sixm().await {
                    let info = sixm.fetch_server_info(native_id).await?;
                    return Ok(UnifiedServer {
                        id: format!("sixm-{}", info.id),
                        name: info.name,
                        host: info.host,
                        port: info.port,
                        players: info.players,
                        max_players: info.max_players,
                        gamemode: info.gamemode,
                        map: info.map,
                        region: Some(info.region),
                        tags: info.tags,
                        featured: info.featured,
                        version: info.version,
                        passworded: info.passworded,
                        backend: BackendType::AltVi,
                        native_id: info.id,
                        official: true,
                    });
                }
            }
            
            // Fallback to cached
            self.servers.iter()
                .find(|s| s.id == server_id)
                .cloned()
                .ok_or_else(|| anyhow::anyhow!("Server not found"))
        }

        async fn connect(&mut self, params: ConnectParams) -> Result<MPSession> {
            let server = params.server.clone();
            
            // Determine which backend client to use based on server's native_id
            let session = if server.native_id.starts_with("vimp-") || server.backend == BackendType::Vimp {
                // Use VI:MP client
                let vimp = self.ensure_vimp().await?;
                vimp.connect(&crate::mp::types::Server {
                    id: server.native_id.clone(),
                    name: server.name.clone(),
                    host: server.host.clone(),
                    port: server.port,
                    players: server.players,
                    max_players: server.max_players,
                    gamemode: server.gamemode.clone(),
                    map: server.map.clone(),
                    ping: 0,
                    version: server.version.clone(),
                    passworded: server.passworded,
                    language: "en".to_string(),
                    tags: server.tags.clone(),
                    featured: server.featured,
                }, &params.username, params.password.as_deref()).await?;
                
                let mps = MPSession {
                    server: server.clone(),
                    username: params.username.clone(),
                    character: params.character.clone(),
                    outfit: params.outfit.clone(),
                    connected_at: chrono::Utc::now(),
                    backend: BackendType::Vimp,
                    backend_data: serde_json::json!({}),
                };
                mps
            } else if server.native_id.starts_with("sixm-") || server.backend == BackendType::SixM {
                // Use SixM client
                let sixm = self.ensure_sixm().await?;
                let sixm_session = sixm.join_freeroam(&crate::mp::sixm::SixMServer {
                    id: server.native_id.clone(),
                    name: server.name.clone(),
                    host: server.host.clone(),
                    port: server.port,
                    players: server.players,
                    max_players: server.max_players,
                    gamemode: server.gamemode.clone(),
                    map: server.map.clone(),
                    region: server.region.as_ref().map(|s| s.as_str()).unwrap_or_default().to_string(),
                    tags: server.tags.clone(),
                    featured: server.featured,
                    version: server.version.clone(),
                    passworded: server.passworded,
                    backend: "sixm".to_string(),
                }, &params.profile_id.unwrap_or_default()).await?;
                
                let mps = MPSession {
                    server: server.clone(),
                    username: params.username.clone(),
                    character: params.character.clone(),
                    outfit: params.outfit.clone(),
                    connected_at: chrono::Utc::now(),
                    backend: BackendType::SixM,
                    backend_data: serde_json::to_value(sixm_session).unwrap_or_default(),
                };
                mps
            } else {
                // Default to VI:MP for alt:VI native
                let vimp = self.ensure_vimp().await?;
                vimp.connect(&crate::mp::types::Server {
                    id: server.native_id.clone(),
                    name: server.name.clone(),
                    host: server.host.clone(),
                    port: server.port,
                    players: server.players,
                    max_players: server.max_players,
                    gamemode: server.gamemode.clone(),
                    map: server.map.clone(),
                    ping: 0,
                    version: server.version.clone(),
                    passworded: server.passworded,
                    language: "en".to_string(),
                    tags: server.tags.clone(),
                    featured: server.featured,
                }, &params.username, params.password.as_deref()).await?;
                
                let mps = MPSession {
                    server: server.clone(),
                    username: params.username.clone(),
                    character: params.character.clone(),
                    outfit: params.outfit.clone(),
                    connected_at: chrono::Utc::now(),
                    backend: BackendType::AltVi,
                    backend_data: serde_json::json!({}),
                };
                mps
            };

            self.session = Some(session.clone());
            Ok(session)
        }

        async fn disconnect(&mut self) -> Result<()> {
            if let Some(vimp) = self.vimp_client.as_mut() {
                vimp.disconnect().await;
            }
            if let Some(sixm) = self.sixm_client.as_mut() {
                sixm.leave_session().await.ok();
            }
            self.session = None;
            Ok(())
        }

        fn get_session(&self) -> Option<MPSession> {
            self.session.clone()
        }

        fn send_chat(&self, message: &str, channel: &ChatChannel) {
            if let Some(vimp) = &self.vimp_client {
                vimp.send_chat(message, channel);
            }
            if let Some(sixm) = &self.sixm_client {
                sixm.send_chat(message, channel);
            }
        }

        fn send_voice(&self, data: Vec<u8>) {
            if let Some(vimp) = &self.vimp_client {
                vimp.send_voice(data.clone());
            }
            if let Some(sixm) = &self.sixm_client {
                sixm.send_voice(data);
            }
        }

        fn event_receiver(&self) -> broadcast::Receiver<MPEvent> {
            self.event_tx.subscribe()
        }
    }
}
