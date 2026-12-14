package assistant

type ProviderConfig struct {
	Provider  string `json:"provider"`  // groq | openrouter | ollama | local
	APIKey    string `json:"apiKey"`
	BaseURL   string `json:"baseUrl"`
	Model     string `json:"model"`
	SwarmMode bool   `json:"swarmMode"`
}

type ModelOption struct {
	ID    string `json:"id"`
	Label string `json:"label"`
}

type ChatMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type TurnRequest struct {
	RepoPath         string        `json:"repoPath"`
	ActiveWorkspace  string        `json:"activeWorkspace"`
	ActiveSpecID     string        `json:"activeSpecId"`
	AttachedSpecPath string        `json:"attachedSpecPath"`
	Prompt           string        `json:"prompt"`
	Messages         []ChatMessage `json:"messages"`
	SwarmPlan        bool          `json:"swarmPlan"`
}

type SwarmStageEvent struct {
	StageID   string `json:"stageId"`
	Label     string `json:"label"`
	Role      string `json:"role"`
	Status    string `json:"status"` // running | done | skipped | error
	TokensEst int    `json:"tokensEst"`
	Summary   string `json:"summary"`
}

type HandoffPlan struct {
	Title         string   `json:"title"`
	Gate          string   `json:"gate"`
	TargetSpecs   []string `json:"targetSpecs"`
	Kept          []string `json:"kept"`
	Cut           []string `json:"cut"`
	SafetyFloor   []string `json:"safetyFloor"`
	FilesToRead   []string `json:"filesToRead"`
	MountedIn     []string `json:"mountedIn"`
	HandoffPrompt string   `json:"handoffPrompt"`
}

type TurnResponse struct {
	Reply            string            `json:"reply"`
	ModelUsed        string            `json:"modelUsed"`
	Provider         string            `json:"provider"`
	ContextTokensEst int               `json:"contextTokensEst"`
	RepoTokensEst    int               `json:"repoTokensEst"`
	SavingsPercent   int               `json:"savingsPercent"`
	Stages           []SwarmStageEvent `json:"stages"`
	Handoff          *HandoffPlan      `json:"handoff,omitempty"`
}
