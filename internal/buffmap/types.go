package buffmap

type BuffCoreItem struct {
	Text string `json:"text"`
	Done bool   `json:"done"`
}

type BuffChunk struct {
	ID             string   `json:"id"`
	Capability     string   `json:"capability"`
	MountedIn      []string `json:"mountedIn"`
	CodeFiles      []string `json:"codeFiles"`
	MissingFiles   []string `json:"missingFiles"`
	SpecAnchor     string   `json:"specAnchor"`
	EstTokens      int      `json:"estTokens"`
	RepoTokens     int      `json:"repoTokens"`
	SavingsPercent int      `json:"savingsPercent"`
}

type LatNode struct {
	Name          string   `json:"name"`
	RelPath       string   `json:"relPath"`
	Title         string   `json:"title"`
	Links         []string `json:"links"`
	Summary       string   `json:"summary"`
	TokenEstimate int      `json:"tokenEstimate"`
}

type BuffDoctorFinding struct {
	Severity   string `json:"severity"` // error | warning | info
	Category   string `json:"category"` // chunk | lat | state | profile
	Message    string `json:"message"`
	TargetPath string `json:"targetPath,omitempty"`
}

type BuffWorkspaceDetail struct {
	RepoPath          string              `json:"repoPath"`
	ProjectName       string              `json:"projectName"`
	HasBuff           bool                `json:"hasBuff"`
	HasLat            bool                `json:"hasLat"`
	Gate              string              `json:"gate"`
	Track             string              `json:"track"`
	Branch            string              `json:"branch"`
	Goal              string              `json:"goal"`
	ActiveSpecs       []string            `json:"activeSpecs"`
	NextGate          string              `json:"nextGate"`
	CoreItems         []BuffCoreItem      `json:"coreItems"`
	CoreDone          int                 `json:"coreDone"`
	CoreTotal         int                 `json:"coreTotal"`
	SafetyFloor       []string            `json:"safetyFloor"`
	CutList           []string            `json:"cutList"`
	Chunks            []BuffChunk         `json:"chunks"`
	StateRaw          string              `json:"stateRaw"`
	MapRaw            string              `json:"mapRaw"`
	ArchRaw           string              `json:"archRaw"`
	LatNodes          []LatNode           `json:"latNodes"`
	LatAnchorCount    int                 `json:"latAnchorCount"`
	TotalRepoFiles    int                 `json:"totalRepoFiles"`
	TotalRepoTokens   int                 `json:"totalRepoTokens"`
	AvgChunkTokens    int                 `json:"avgChunkTokens"`
	AvgSavingsPercent int                 `json:"avgSavingsPercent"`
	Findings          []BuffDoctorFinding `json:"findings"`
}

type GlobalBuffProfile struct {
	BuffHome         string `json:"buffHome"`
	CodingStylePath  string `json:"codingStylePath"`
	CodingStyle      string `json:"codingStyle"`
	CodingHabitsPath string `json:"codingHabitsPath"`
	CodingHabits     string `json:"codingHabits"`
}
