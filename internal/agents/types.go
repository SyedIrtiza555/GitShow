package agents

type SpecItem struct {
	ID             string `json:"id"`
	Category       string `json:"category"`
	Name           string `json:"name"`
	Path           string `json:"path"`
	ItemType       string `json:"itemType"`
	Enabled        bool   `json:"enabled"`
	ReadOnly       bool   `json:"readOnly"`
	IsJunction     bool   `json:"isJunction"`
	LinkTarget     string `json:"linkTarget,omitempty"`
	SizeBytes      int64  `json:"sizeBytes"`
	TokenEstimate  int    `json:"tokenEstimate"`
	HealthStatus   string `json:"healthStatus"`
	HealthNote     string `json:"healthNote"`
	SummarySnippet string `json:"summarySnippet"`
}

type DuplicateGroup struct {
	CanonicalKey string   `json:"canonicalKey"`
	Category     string   `json:"category"`
	Count        int      `json:"count"`
	Paths        []string `json:"paths"`
}

type AgentProfile struct {
	AgentID         string           `json:"agentId"`
	DisplayName     string           `json:"displayName"`
	Badge           string           `json:"badge"`
	AccentColor     string           `json:"accentColor"`
	PrimaryRoot     string           `json:"primaryRoot"`
	RootPaths       []string         `json:"rootPaths"`
	Installed       bool             `json:"installed"`
	TotalItems      int              `json:"totalItems"`
	TotalTokens     int              `json:"totalTokens"`
	BloatedCount    int              `json:"bloatedCount"`
	DuplicateCount  int              `json:"duplicateCount"`
	JunctionCount   int              `json:"junctionCount"`
	Counts          map[string]int   `json:"counts"`
	Items           []SpecItem       `json:"items"`
	DuplicateGroups []DuplicateGroup `json:"duplicateGroups"`
}

type JunctionTargetResult struct {
	AgentID    string `json:"agentId"`
	TargetPath string `json:"targetPath"`
	Status     string `json:"status"` // linked | already_linked | simulated | skipped | error
	BackupPath string `json:"backupPath,omitempty"`
	Message    string `json:"message"`
}

type JunctionSyncResult struct {
	Ok        bool                   `json:"ok"`
	SourceDir string                 `json:"sourceDir"`
	SkillName string                 `json:"skillName"`
	DryRun    bool                   `json:"dryRun"`
	Results   []JunctionTargetResult `json:"results"`
	Summary   string                 `json:"summary"`
}
