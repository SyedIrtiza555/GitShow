package assistant

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"

	"gitgraph/internal/buffmap"
)

type Service struct {
	mu           sync.RWMutex
	turnMu       sync.Mutex
	turnCancel   context.CancelFunc
	dataDir      string
	homeDir      string
	buffService  *buffmap.Service
	httpClient   *http.Client
	onStageEvent func(SwarmStageEvent)
	config       ProviderConfig
}

func NewService(baseDataDir, homeOverride string, buffSvc *buffmap.Service) *Service {
	home := strings.TrimSpace(homeOverride)
	if home == "" {
		if h, err := os.UserHomeDir(); err == nil && h != "" {
			home = h
		} else {
			home = os.Getenv("USERPROFILE")
		}
	}
	dataDir := filepath.Join(baseDataDir, "assistant")
	_ = os.MkdirAll(dataDir, 0755)
	s := &Service{
		dataDir:     dataDir,
		homeDir:     home,
		buffService: buffSvc,
		httpClient:  &http.Client{Timeout: 90 * time.Second},
	}
	s.loadConfig()
	return s
}

func (s *Service) SetStageListener(fn func(SwarmStageEvent)) {
	s.turnMu.Lock()
	s.onStageEvent = fn
	s.turnMu.Unlock()
}

func (s *Service) emitStage(ev SwarmStageEvent) {
	s.turnMu.Lock()
	fn := s.onStageEvent
	s.turnMu.Unlock()
	if fn != nil {
		fn(ev)
	}
}

func (s *Service) CancelTurn() bool {
	s.turnMu.Lock()
	cancel := s.turnCancel
	s.turnMu.Unlock()
	if cancel != nil {
		cancel()
		return true
	}
	return false
}

func (s *Service) configPath() string {
	return filepath.Join(s.dataDir, "assistant_config.json")
}

func (s *Service) loadConfig() {
	cfg := ProviderConfig{
		Provider:  "groq",
		BaseURL:   "https://api.groq.com/openai/v1",
		Model:     "openai/gpt-oss-120b",
		SwarmMode: true,
	}
	if raw, err := os.ReadFile(s.configPath()); err == nil {
		_ = json.Unmarshal(raw, &cfg)
	}
	// Fallback key discovery from env or Agent Atlas settings (never persisted back unless saved)
	if strings.TrimSpace(cfg.APIKey) == "" {
		if env := strings.TrimSpace(os.Getenv("GROQ_API_KEY")); env != "" && cfg.Provider == "groq" {
			cfg.APIKey = env
		} else if env := strings.TrimSpace(os.Getenv("OPENROUTER_API_KEY")); env != "" && cfg.Provider == "openrouter" {
			cfg.APIKey = env
		} else if cfg.Provider == "groq" {
			atlasPath := filepath.Join(s.homeDir, ".agent-config", "agent_atlas_settings.json")
			if raw, err := os.ReadFile(atlasPath); err == nil {
				var parsed struct {
					GroqApiKey string `json:"groqApiKey"`
				}
				if json.Unmarshal(raw, &parsed) == nil && strings.TrimSpace(parsed.GroqApiKey) != "" {
					cfg.APIKey = strings.TrimSpace(parsed.GroqApiKey)
				}
			}
		}
	}
	normalizeProviderConfig(&cfg)
	s.mu.Lock()
	s.config = cfg
	s.mu.Unlock()
}

func normalizeProviderConfig(cfg *ProviderConfig) {
	p := strings.ToLower(strings.TrimSpace(cfg.Provider))
	if p == "" {
		p = "groq"
	}
	cfg.Provider = p
	switch p {
	case "groq":
		if strings.TrimSpace(cfg.BaseURL) == "" || strings.Contains(cfg.BaseURL, "openrouter") || strings.Contains(cfg.BaseURL, "11434") {
			cfg.BaseURL = "https://api.groq.com/openai/v1"
		}
		if strings.TrimSpace(cfg.Model) == "" {
			cfg.Model = "openai/gpt-oss-120b"
		}
	case "openrouter":
		if strings.TrimSpace(cfg.BaseURL) == "" || strings.Contains(cfg.BaseURL, "groq") || strings.Contains(cfg.BaseURL, "11434") {
			cfg.BaseURL = "https://openrouter.ai/api/v1"
		}
		if strings.TrimSpace(cfg.Model) == "" {
			cfg.Model = "qwen/qwen3-coder:free"
		}
	case "ollama":
		if strings.TrimSpace(cfg.BaseURL) == "" || strings.Contains(cfg.BaseURL, "groq") || strings.Contains(cfg.BaseURL, "openrouter") {
			cfg.BaseURL = "http://localhost:11434/v1"
		}
		if strings.TrimSpace(cfg.Model) == "" {
			cfg.Model = "qwen2.5-coder:7b"
		}
	case "local":
		cfg.BaseURL = ""
		cfg.Model = "buff-local-deterministic"
	}
}

func (s *Service) GetConfig() ProviderConfig {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.config
}

func (s *Service) SaveConfig(next ProviderConfig) (ProviderConfig, error) {
	normalizeProviderConfig(&next)
	raw, err := json.MarshalIndent(next, "", "  ")
	if err != nil {
		return next, err
	}
	tmp := s.configPath() + ".tmp"
	if err := os.WriteFile(tmp, raw, 0600); err != nil {
		return next, err
	}
	if err := os.Rename(tmp, s.configPath()); err != nil {
		_ = os.WriteFile(s.configPath(), raw, 0600)
		_ = os.Remove(tmp)
	}
	s.mu.Lock()
	s.config = next
	s.mu.Unlock()
	return next, nil
}

func (s *Service) FetchModels() ([]ModelOption, error) {
	cfg := s.GetConfig()
	if cfg.Provider == "local" {
		return []ModelOption{{ID: "buff-local-deterministic", Label: "Buff Local Deterministic (0 Tokens)"}}, nil
	}
	if cfg.Provider != "ollama" && strings.TrimSpace(cfg.APIKey) == "" {
		return defaultModelsForProvider(cfg.Provider), nil
	}

	endpoint := strings.TrimRight(cfg.BaseURL, "/") + "/models"
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return defaultModelsForProvider(cfg.Provider), nil
	}
	if cfg.APIKey != "" {
		req.Header.Set("Authorization", "Bearer "+cfg.APIKey)
	}
	resp, err := s.httpClient.Do(req)
	if err != nil {
		return defaultModelsForProvider(cfg.Provider), nil
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return defaultModelsForProvider(cfg.Provider), nil
	}

	var payload struct {
		Data []struct {
			ID     string `json:"id"`
			Active *bool  `json:"active"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return defaultModelsForProvider(cfg.Provider), nil
	}

	out := []ModelOption{}
	for _, m := range payload.Data {
		if m.Active != nil && !*m.Active {
			continue
		}
		low := strings.ToLower(m.ID)
		if strings.Contains(low, "whisper") || strings.Contains(low, "tts") ||
			strings.Contains(low, "embed") || strings.Contains(low, "guard") ||
			strings.Contains(low, "orpheus") {
			continue
		}
		out = append(out, ModelOption{ID: m.ID, Label: m.ID})
	}
	if len(out) == 0 {
		return defaultModelsForProvider(cfg.Provider), nil
	}
	sort.Slice(out, func(i, j int) bool {
		score := func(id string) int {
			l := strings.ToLower(id)
			switch {
			case strings.Contains(l, "120b"):
				return 0
			case strings.Contains(l, "qwen"):
				return 1
			case strings.Contains(l, "20b"):
				return 2
			default:
				return 3
			}
		}
		si, sj := score(out[i].ID), score(out[j].ID)
		if si != sj {
			return si < sj
		}
		return out[i].ID < out[j].ID
	})
	return out, nil
}

func defaultModelsForProvider(provider string) []ModelOption {
	switch provider {
	case "openrouter":
		return []ModelOption{
			{ID: "qwen/qwen3-coder:free", Label: "Qwen3 Coder (OpenRouter)"},
			{ID: "deepseek/deepseek-chat-v3-0324:free", Label: "DeepSeek V3"},
			{ID: "google/gemini-2.5-flash", Label: "Gemini 2.5 Flash"},
		}
	case "ollama":
		return []ModelOption{
			{ID: "qwen2.5-coder:7b", Label: "Qwen 2.5 Coder 7B (Local)"},
			{ID: "llama3.2:latest", Label: "Llama 3.2 (Local)"},
		}
	default:
		return []ModelOption{
			{ID: "openai/gpt-oss-120b", Label: "GPT-OSS 120B (Groq)"},
			{ID: "qwen/qwen3.8-27b", Label: "Qwen 3.8 27B (Groq)"},
			{ID: "openai/gpt-oss-20b", Label: "GPT-OSS 20B (Fast)"},
		}
	}
}

// RunTurn executes a low-token Buff-native turn.
// - Step 0 always runs a deterministic 0-token pre-scan of .buff/, lat.md/, and scoped chunk files.
// - If provider is "local" or no API key is configured, returns a high-craft deterministic Buff Handoff Plan (0 tokens).
// - When SwarmPlan is enabled with a configured LLM/Ollama provider, runs the 4-stage diversified operation loop.
func (s *Service) RunTurn(req TurnRequest) (*TurnResponse, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	s.turnMu.Lock()
	s.turnCancel = cancel
	s.turnMu.Unlock()
	defer func() {
		cancel()
		s.turnMu.Lock()
		s.turnCancel = nil
		s.turnMu.Unlock()
	}()

	cfg := s.GetConfig()
	stages := []SwarmStageEvent{}
	recordStage := func(ev SwarmStageEvent) {
		for i := range stages {
			if stages[i].StageID == ev.StageID {
				stages[i] = ev
				s.emitStage(ev)
				return
			}
		}
		stages = append(stages, ev)
		s.emitStage(ev)
	}

	// Stage 1: Deterministic Local Buff Scout (0 LLM Tokens)
	recordStage(SwarmStageEvent{
		StageID: "scout",
		Label:   "Map & Reuse Scout",
		Role:    "Deterministic Local Scanner",
		Status:  "running",
		Summary: "Reading .buff/map.md, lat.md, and scoped chunk files…",
	})

	scopedContext, detail, repoTokens, chunkTokens := s.buildLowTokenContext(req)
	savings := 0
	if repoTokens > 0 && chunkTokens < repoTokens {
		savings = int(float64(repoTokens-chunkTokens) / float64(repoTokens) * 100.0)
		if savings > 99 {
			savings = 99
		}
	}

	scoutSummary := fmt.Sprintf("Scoped ~%d tok vs ~%d repo tok (%d%% saved)", chunkTokens, repoTokens, savings)
	recordStage(SwarmStageEvent{
		StageID:   "scout",
		Label:     "Map & Reuse Scout",
		Role:      "Deterministic Local Scanner",
		Status:    "done",
		TokensEst: 0,
		Summary:   scoutSummary,
	})

	useSwarm := req.SwarmPlan || cfg.SwarmMode
	hasRemote := cfg.Provider == "ollama" || (cfg.Provider != "local" && strings.TrimSpace(cfg.APIKey) != "")

	// Zero-token deterministic local Buff Analyzer fallback when offline or in local mode
	if !hasRemote {
		handoff := buildDeterministicHandoff(req, detail, scopedContext)
		recordStage(SwarmStageEvent{
			StageID:   "synthesizer",
			Label:     "Local Buff Handoff",
			Role:      "Zero-Token Synthesizer",
			Status:    "done",
			TokensEst: 0,
			Summary:   "Generated deterministic handoff card (add Groq/OpenRouter/Ollama in System & Vault for live LLM passes)",
		})
		return &TurnResponse{
			Reply: fmt.Sprintf(
				"### Buff Local Deep-Analysis (0 Tokens Spent)\n\nScoped context loaded cleanly (**%d%% token savings** vs scanning the whole repository). A universal Buff Context-Handoff card is ready below—copy it directly into Antigravity, Claude Code, Codex, or OpenCode, or configure Groq / OpenRouter / Ollama in **System & Vault** for live multi-pass swarm critiques.",
				savings,
			),
			ModelUsed:        "buff-local-deterministic",
			Provider:         "local",
			ContextTokensEst: chunkTokens,
			RepoTokensEst:    repoTokens,
			SavingsPercent:   savings,
			Stages:           stages,
			Handoff:          handoff,
		}, nil
	}

	// Single-pass concise chat when Swarm mode is OFF
	if !useSwarm {
		recordStage(SwarmStageEvent{
			StageID: "chat",
			Label:   "Scoped Buff Turn",
			Role:    cfg.Model,
			Status:  "running",
			Summary: "Running low-token scoped analysis…",
		})
		sysPrompt := "You are a Buff-Protocol native software architect. Answer concisely in plain English with semantic bolding. Rely ONLY on the scoped context provided; respect Safety Floor invariants and Cut List."
		userPayload := fmt.Sprintf("SCOPED CONTEXT (~%d tokens):\n%s\n\nUSER REQUEST:\n%s", chunkTokens, scopedContext, req.Prompt)
		reply, usedModel, err := s.callChatWithRecovery(ctx, cfg, sysPrompt, userPayload)
		if err != nil {
			recordStage(SwarmStageEvent{StageID: "chat", Label: "Scoped Buff Turn", Role: cfg.Model, Status: "error", Summary: err.Error()})
			return nil, err
		}
		recordStage(SwarmStageEvent{StageID: "chat", Label: "Scoped Buff Turn", Role: usedModel, Status: "done", TokensEst: chunkTokens + len(reply)/4, Summary: "Completed concise scoped reply"})
		return &TurnResponse{
			Reply:            reply,
			ModelUsed:        usedModel,
			Provider:         cfg.Provider,
			ContextTokensEst: chunkTokens,
			RepoTokensEst:    repoTokens,
			SavingsPercent:   savings,
			Stages:           stages,
		}, nil
	}

	// Operation-Based Diversified Swarm Loop (3 lightweight specialized LLM passes after deterministic Scout)
	// Pass 2: Architecture & UX Critic
	recordStage(SwarmStageEvent{
		StageID: "critic",
		Label:   "Arch & UX Critic",
		Role:    "Chesterton's Fence + Reuse",
		Status:  "running",
		Summary: "Checking Mounted In surfaces, reuse opportunities, and UX laws…",
	})
	criticSys := "You are the Buff Architecture & UX Critic. In <= 6 crisp bullets, identify: (1) which existing S## chunk to extend instead of duplicating, (2) Mounted In surfaces at risk (Chesterton's Fence), and (3) Jakob/Hick/Doherty UX considerations."
	criticOut, usedModel, err := s.callChatWithRecovery(ctx, cfg, criticSys, fmt.Sprintf("CONTEXT:\n%s\n\nGOAL:\n%s", scopedContext, req.Prompt))
	if err != nil {
		recordStage(SwarmStageEvent{StageID: "critic", Label: "Arch & UX Critic", Role: cfg.Model, Status: "error", Summary: err.Error()})
		return nil, err
	}
	recordStage(SwarmStageEvent{
		StageID:   "critic",
		Label:     "Arch & UX Critic",
		Role:      usedModel,
		Status:    "done",
		TokensEst: (len(scopedContext) + len(criticOut)) / 4,
		Summary:   "Mapped reuse & Mounted In impact",
	})

	// Pass 3: Inversion & Safety Auditor
	recordStage(SwarmStageEvent{
		StageID: "safety",
		Label:   "Inversion & Safety",
		Role:    "Failure-Mode Auditor",
		Status:  "running",
		Summary: "Probing data-loss, silent failure, and permission boundaries…",
	})
	safetySys := "You are the Buff Inversion & Safety Auditor. Ask 'How could this lose data, fail silently, or cause regressions?' Output <= 5 immutable Safety Floor bullets and <= 3 items to CUT (YAGNI)."
	safetyOut, _, err := s.callChatWithRecovery(ctx, cfg, safetySys, fmt.Sprintf("GOAL:\n%s\n\nCRITIC NOTES:\n%s", req.Prompt, criticOut))
	if err != nil {
		recordStage(SwarmStageEvent{StageID: "safety", Label: "Inversion & Safety", Role: usedModel, Status: "error", Summary: err.Error()})
		return nil, err
	}
	recordStage(SwarmStageEvent{
		StageID:   "safety",
		Label:     "Inversion & Safety",
		Role:      usedModel,
		Status:    "done",
		TokensEst: (len(criticOut) + len(safetyOut)) / 4,
		Summary:   "Locked Safety Floor & YAGNI cuts",
	})

	// Pass 4: Pareto Cut & Universal Handoff Synthesizer
	recordStage(SwarmStageEvent{
		StageID: "synthesizer",
		Label:   "Pareto Handoff Synthesizer",
		Role:    "Buff Plan Generator",
		Status:  "running",
		Summary: "Compiling 80/20 Buff Plan & Universal Context-Handoff Card…",
	})
	synthSys := `You are the Buff Pareto Plan Synthesizer. Merge the Critic and Safety outputs into strict JSON ONLY (no markdown fences) with this exact schema:
{"title":"string","gate":"SPECIFY|CUT|IMPL","targetSpecs":["S01"],"kept":["..."],"cut":["..."],"safetyFloor":["..."],"filesToRead":["..."],"mountedIn":["..."],"handoffPrompt":"Compact self-contained Buff execution prompt for any coding agent","summaryMarkdown":"Short plain-English summary with semantic bolding"}`
	synthIn := fmt.Sprintf("GOAL:\n%s\n\nSCOPED CONTEXT:\n%s\n\nCRITIC:\n%s\n\nSAFETY:\n%s", req.Prompt, scopedContext, criticOut, safetyOut)
	synthRaw, _, err := s.callChatWithRecovery(ctx, cfg, synthSys, synthIn)
	if err != nil {
		recordStage(SwarmStageEvent{StageID: "synthesizer", Label: "Pareto Handoff Synthesizer", Role: usedModel, Status: "error", Summary: err.Error()})
		return nil, err
	}

	handoff, summaryMd := parseSynthesizedHandoff(synthRaw, req, detail, scopedContext)
	recordStage(SwarmStageEvent{
		StageID:   "synthesizer",
		Label:     "Pareto Handoff Synthesizer",
		Role:      usedModel,
		Status:    "done",
		TokensEst: (len(synthIn) + len(synthRaw)) / 4,
		Summary:   fmt.Sprintf("Ready: %d kept / %d cut / %d files", len(handoff.Kept), len(handoff.Cut), len(handoff.FilesToRead)),
	})

	return &TurnResponse{
		Reply:            summaryMd,
		ModelUsed:        usedModel,
		Provider:         cfg.Provider,
		ContextTokensEst: chunkTokens,
		RepoTokensEst:    repoTokens,
		SavingsPercent:   savings,
		Stages:           stages,
		Handoff:          handoff,
	}, nil
}

func (s *Service) buildLowTokenContext(req TurnRequest) (string, *buffmap.BuffWorkspaceDetail, int, int) {
	parts := []string{}
	var detail *buffmap.BuffWorkspaceDetail
	repoTokens := 0

	if strings.TrimSpace(req.RepoPath) != "" && s.buffService != nil {
		if d, err := s.buffService.ScanWorkspace(req.RepoPath); err == nil {
			detail = d
			repoTokens = d.TotalRepoTokens
		}
		if pack, err := s.buffService.BuildChunkContextPack(req.RepoPath, req.ActiveSpecID); err == nil && pack != "" {
			parts = append(parts, pack)
		}
	}

	if strings.TrimSpace(req.AttachedSpecPath) != "" {
		if raw, err := os.ReadFile(req.AttachedSpecPath); err == nil {
			txt := string(raw)
			if len(txt) > 3500 {
				txt = txt[:3500] + "\n...[truncated]..."
			}
			parts = append(parts, fmt.Sprintf("## Attached Spec (%s)\n%s", filepath.Base(req.AttachedSpecPath), txt))
		}
	}

	if len(parts) == 0 {
		parts = append(parts, fmt.Sprintf("Active Workspace: %s (No repository mapped yet)", req.ActiveWorkspace))
	}

	joined := strings.Join(parts, "\n\n")
	// Hard token safety cap (~12,000 chars = ~3,000 tokens) to stay well inside fast Groq TPM limits
	if len(joined) > 12000 {
		joined = joined[:12000] + "\n...[context capped for low-token efficiency]..."
	}
	return joined, detail, repoTokens, len(joined) / 4
}

func buildDeterministicHandoff(req TurnRequest, detail *buffmap.BuffWorkspaceDetail, scopedContext string) *HandoffPlan {
	plan := &HandoffPlan{
		Title:       "Buff Scoped Context Handoff",
		Gate:        "SPECIFY",
		TargetSpecs: []string{},
		Kept:        []string{},
		Cut:         []string{},
		SafetyFloor: []string{},
		FilesToRead: []string{},
		MountedIn:   []string{},
	}
	if detail != nil {
		plan.Title = fmt.Sprintf("%s — Low-Token Handoff", detail.ProjectName)
		if detail.Gate != "" {
			plan.Gate = detail.Gate
		}
		plan.SafetyFloor = append(plan.SafetyFloor, detail.SafetyFloor...)
		plan.Cut = append(plan.Cut, detail.CutList...)
		for _, c := range detail.Chunks {
			if req.ActiveSpecID == "" || strings.EqualFold(c.ID, req.ActiveSpecID) {
				plan.TargetSpecs = append(plan.TargetSpecs, c.ID)
				plan.Kept = append(plan.Kept, fmt.Sprintf("%s: %s", c.ID, c.Capability))
				plan.FilesToRead = append(plan.FilesToRead, c.CodeFiles...)
				plan.MountedIn = append(plan.MountedIn, c.MountedIn...)
			}
		}
	}
	if req.AttachedSpecPath != "" {
		plan.FilesToRead = append(plan.FilesToRead, req.AttachedSpecPath)
	}
	if len(plan.Kept) == 0 {
		plan.Kept = append(plan.Kept, strings.TrimSpace(req.Prompt))
	}
	if len(plan.SafetyFloor) == 0 {
		plan.SafetyFloor = append(plan.SafetyFloor, "Preserve existing workflows without regression; verify with deterministic tests before DONE.")
	}
	plan.HandoffPrompt = fmt.Sprintf("%s\n\n## Task Goal\n%s\n\n## Execution Rules\n1. Read ONLY the listed files before proposing edits.\n2. Verify every Mounted In surface (Chesterton's Fence).\n3. Run deterministic build & tests before completion.", scopedContext, strings.TrimSpace(req.Prompt))
	return plan
}

func parseSynthesizedHandoff(raw string, req TurnRequest, detail *buffmap.BuffWorkspaceDetail, scopedContext string) (*HandoffPlan, string) {
	cleaned := stripThinkingAndFences(raw)
	if start := strings.Index(cleaned, "{"); start >= 0 {
		if end := strings.LastIndex(cleaned, "}"); end > start {
			cleaned = cleaned[start : end+1]
		}
	}
	var parsed struct {
		Title           string   `json:"title"`
		Gate            string   `json:"gate"`
		TargetSpecs     []string `json:"targetSpecs"`
		Kept            []string `json:"kept"`
		Cut             []string `json:"cut"`
		SafetyFloor     []string `json:"safetyFloor"`
		FilesToRead     []string `json:"filesToRead"`
		MountedIn       []string `json:"mountedIn"`
		HandoffPrompt   string   `json:"handoffPrompt"`
		SummaryMarkdown string   `json:"summaryMarkdown"`
	}
	if err := json.Unmarshal([]byte(cleaned), &parsed); err == nil && parsed.Title != "" {
		hp := &HandoffPlan{
			Title:         parsed.Title,
			Gate:          parsed.Gate,
			TargetSpecs:   nonNilSlice(parsed.TargetSpecs),
			Kept:          nonNilSlice(parsed.Kept),
			Cut:           nonNilSlice(parsed.Cut),
			SafetyFloor:   nonNilSlice(parsed.SafetyFloor),
			FilesToRead:   nonNilSlice(parsed.FilesToRead),
			MountedIn:     nonNilSlice(parsed.MountedIn),
			HandoffPrompt: parsed.HandoffPrompt,
		}
		if hp.HandoffPrompt == "" {
			hp.HandoffPrompt = buildDeterministicHandoff(req, detail, scopedContext).HandoffPrompt
		}
		summary := strings.TrimSpace(parsed.SummaryMarkdown)
		if summary == "" {
			summary = fmt.Sprintf("Compiled **%s** (`%d` kept core items, `%d` cut, `%d` target files). Review the visual handoff card below.", hp.Title, len(hp.Kept), len(hp.Cut), len(hp.FilesToRead))
		}
		return hp, summary
	}

	fallback := buildDeterministicHandoff(req, detail, scopedContext)
	return fallback, stripThinkingAndFences(raw)
}

func (s *Service) callChatWithRecovery(ctx context.Context, cfg ProviderConfig, systemPrompt, userPrompt string) (string, string, error) {
	reply, status, err := s.executeChatRequest(ctx, cfg, cfg.Model, systemPrompt, userPrompt)
	if err == nil {
		return reply, cfg.Model, nil
	}
	// Auto-recover from 404 model_not_found by discovering live models
	if status == http.StatusNotFound {
		if models, mErr := s.FetchModels(); mErr == nil && len(models) > 0 {
			fallbackModel := models[0].ID
			reply2, _, err2 := s.executeChatRequest(ctx, cfg, fallbackModel, systemPrompt, userPrompt)
			if err2 == nil {
				cfg.Model = fallbackModel
				_, _ = s.SaveConfig(cfg)
				return reply2, fallbackModel, nil
			}
			return "", fallbackModel, err2
		}
	}
	return "", cfg.Model, err
}

func (s *Service) executeChatRequest(ctx context.Context, cfg ProviderConfig, model, systemPrompt, userPrompt string) (string, int, error) {
	endpoint := strings.TrimRight(cfg.BaseURL, "/") + "/chat/completions"
	bodyObj := map[string]any{
		"model":       model,
		"temperature": 0.2,
		"messages": []map[string]string{
			{"role": "system", "content": systemPrompt},
			{"role": "user", "content": userPrompt},
		},
	}
	rawBody, err := json.Marshal(bodyObj)
	if err != nil {
		return "", 0, err
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(rawBody))
	if err != nil {
		return "", 0, err
	}
	req.Header.Set("Content-Type", "application/json")
	if strings.TrimSpace(cfg.APIKey) != "" {
		req.Header.Set("Authorization", "Bearer "+strings.TrimSpace(cfg.APIKey))
	}

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return "", 0, err
	}
	defer resp.Body.Close()

	respBytes, _ := io.ReadAll(resp.Body)
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		msg := strings.TrimSpace(string(respBytes))
		if len(msg) > 280 {
			msg = msg[:280] + "..."
		}
		return "", resp.StatusCode, fmt.Errorf("%s API HTTP %d: %s", cfg.Provider, resp.StatusCode, msg)
	}

	var parsed struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
	}
	if err := json.Unmarshal(respBytes, &parsed); err != nil {
		return "", resp.StatusCode, err
	}
	if len(parsed.Choices) == 0 {
		return "", resp.StatusCode, fmt.Errorf("provider returned empty choices")
	}
	return stripThinkingAndFences(parsed.Choices[0].Message.Content), resp.StatusCode, nil
}

var reThink = regexp.MustCompile(`(?is)<think>[\s\S]*?</think>`)

func stripThinkingAndFences(raw string) string {
	s := strings.TrimSpace(reThink.ReplaceAllString(raw, ""))
	if strings.HasPrefix(s, "```") && strings.HasSuffix(s, "```") {
		if nl := strings.Index(s, "\n"); nl >= 0 {
			s = strings.TrimSpace(s[nl+1 : len(s)-3])
		}
	}
	return s
}

func nonNilSlice(in []string) []string {
	if in == nil {
		return []string{}
	}
	return in
}
