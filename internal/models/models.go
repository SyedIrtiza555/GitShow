package models

type HeadInfo struct {
	IsDetached  bool   `json:"isDetached"`
	IsUnborn    bool   `json:"isUnborn"`
	DisplayName string `json:"displayName"`
	ShortSha    string `json:"shortSha"`
	FullSha     string `json:"fullSha"`
	BadgeText   string `json:"badgeText"`
}

func NewHeadInfo(isDetached, isUnborn bool, displayName, shortSha, fullSha string) HeadInfo {
	badge := displayName
	if isUnborn {
		badge = displayName + " (unborn)"
	} else if isDetached {
		badge = "DETACHED · " + shortSha
	}
	return HeadInfo{
		IsDetached:  isDetached,
		IsUnborn:    isUnborn,
		DisplayName: displayName,
		ShortSha:    shortSha,
		FullSha:     fullSha,
		BadgeText:   badge,
	}
}

type ReleaseKind string

const (
	ReleaseNone            ReleaseKind = "none"
	ReleaseTag             ReleaseKind = "tag"
	ReleaseVersionedBranch ReleaseKind = "versionedBranch"
)

type ReleaseInfo struct {
	Kind                ReleaseKind `json:"kind"`
	Label               string      `json:"label"`
	IsMergedIntoDefault *bool       `json:"isMergedIntoDefault"`
	DetailText          string      `json:"detailText"`
	MergeBadgeText      string      `json:"mergeBadgeText"`
}

func NewReleaseInfo(kind ReleaseKind, label string, merged *bool, detail string) ReleaseInfo {
	badge := ""
	if merged != nil {
		switch kind {
		case ReleaseVersionedBranch:
			if *merged {
				badge = "Merged"
			} else {
				badge = "Unmerged"
			}
		case ReleaseTag:
			if *merged {
				badge = "In Default"
			} else {
				badge = "Ahead of Default"
			}
		}
	}
	return ReleaseInfo{
		Kind:                kind,
		Label:               label,
		IsMergedIntoDefault: merged,
		DetailText:          detail,
		MergeBadgeText:      badge,
	}
}

type ChangedFileEntry struct {
	StatusCode     string `json:"statusCode"`
	IndexStatus    string `json:"indexStatus"`
	WorktreeStatus string `json:"worktreeStatus"`
	FilePath       string `json:"filePath"`
	RawPath        string `json:"rawPath"`
	StatusLabel    string `json:"statusLabel"`
	IsUntracked    bool   `json:"isUntracked"`
	HasStaged      bool   `json:"hasStaged"`
	HasUnstaged    bool   `json:"hasUnstaged"`
	IsConflicted   bool   `json:"isConflicted"`
}

type WorkspaceHealth struct {
	IsClean           bool               `json:"isClean"`
	UncommittedCount  int                `json:"uncommittedCount"`
	UntrackedCount    int                `json:"untrackedCount"`
	StagedCount       int                `json:"stagedCount"`
	UnstagedCount     int                `json:"unstagedCount"`
	ConflictedCount   int                `json:"conflictedCount"`
	TotalChangedCount int                `json:"totalChangedCount"`
	SummaryText       string             `json:"summaryText"`
	Files             []ChangedFileEntry `json:"files"`
}

type OperationKind string

const (
	OperationNone       OperationKind = "none"
	OperationMerge      OperationKind = "merge"
	OperationRebase     OperationKind = "rebase"
	OperationCherryPick OperationKind = "cherryPick"
	OperationRevert     OperationKind = "revert"
)

type OperationState struct {
	Kind   OperationKind `json:"kind"`
	Active bool          `json:"active"`
	Label  string        `json:"label"`
}

type BranchSyncState string

const (
	BranchSynced    BranchSyncState = "synced"
	BranchAhead     BranchSyncState = "ahead"
	BranchBehind    BranchSyncState = "behind"
	BranchDiverged  BranchSyncState = "diverged"
	BranchLocalOnly BranchSyncState = "localOnly"
	BranchGone      BranchSyncState = "gone"
)

type BranchHealthItem struct {
	LocalName       string          `json:"localName"`
	UpstreamName    string          `json:"upstreamName"`
	State           BranchSyncState `json:"state"`
	AheadCount      int             `json:"aheadCount"`
	BehindCount     int             `json:"behindCount"`
	IsCurrentHead   bool            `json:"isCurrentHead"`
	ShortSha        string          `json:"shortSha"`
	FullSha         string          `json:"fullSha"`
	StatusPillText  string          `json:"statusPillText"`
	UpstreamDisplay string          `json:"upstreamDisplay"`
	SwimlaneRole    SwimlaneRole    `json:"swimlaneRole"`
}

type RefBadgeKind string

const (
	RefHead         RefBadgeKind = "head"
	RefLocalBranch  RefBadgeKind = "localBranch"
	RefRemoteBranch RefBadgeKind = "remoteBranch"
	RefTag          RefBadgeKind = "tag"
	RefStash        RefBadgeKind = "stash"
)

type RefBadge struct {
	Kind           RefBadgeKind `json:"kind"`
	Label          string       `json:"label"`
	RawRef         string       `json:"rawRef"`
	IsDetachedHead bool         `json:"isDetachedHead"`
}

type RailSegment struct {
	Lane       int  `json:"lane"`
	ColorIndex int  `json:"colorIndex"`
	TopHalf    bool `json:"topHalf"`
	BottomHalf bool `json:"bottomHalf"`
	IsDashed   bool `json:"isDashed"`
}

type ConnectorDirection string

const (
	ConvergeFromTop ConnectorDirection = "convergeFromTop"
	MergeToBottom   ConnectorDirection = "mergeToBottom"
)

type CurveConnector struct {
	FromLane   int                `json:"fromLane"`
	ToLane     int                `json:"toLane"`
	ColorIndex int                `json:"colorIndex"`
	Direction  ConnectorDirection `json:"direction"`
	IsDashed   bool               `json:"isDashed"`
}

// SwimlaneRole classifies branches and commit chains into Vincent Driessen Git-Flow swimlanes.
type SwimlaneRole string

const (
	RoleFeature    SwimlaneRole = "feature"
	RoleDevelop    SwimlaneRole = "develop"
	RoleRelease    SwimlaneRole = "release"
	RoleHotfix     SwimlaneRole = "hotfix"
	RoleProduction SwimlaneRole = "production"
	RoleStash      SwimlaneRole = "stash"
)

type SwimlaneColumn struct {
	ID            string       `json:"id"`
	Role          SwimlaneRole `json:"role"`
	Title         string       `json:"title"`
	Subtitle      string       `json:"subtitle"`
	ColorHex      string       `json:"colorHex"`
	SubLaneCount  int          `json:"subLaneCount"`
	CommitCount   int          `json:"commitCount"`
	BranchNames   []string     `json:"branchNames"`
	DefaultPrefix string       `json:"defaultPrefix"`
}

type CommitNode struct {
	Hash                string           `json:"hash"`
	ShortHash           string           `json:"shortHash"`
	ParentHashes        []string         `json:"parentHashes"`
	Subject             string           `json:"subject"`
	AuthorName          string           `json:"authorName"`
	AuthorEmail         string           `json:"authorEmail"`
	RelativeTime        string           `json:"relativeTime"`
	IsoDate             string           `json:"isoDate"`
	Badges              []RefBadge       `json:"badges"`
	IsHeadCommit        bool             `json:"isHeadCommit"`
	IsMergeCommit       bool             `json:"isMergeCommit"`
	IsStash             bool             `json:"isStash"`
	StashSelector       string           `json:"stashSelector"`
	IsUnpushed          bool             `json:"isUnpushed"`
	RowIndex            int              `json:"rowIndex"`
	NodeLane            int              `json:"nodeLane"`
	NodeColorIndex      int              `json:"nodeColorIndex"`
	LaneSpan            int              `json:"laneSpan"`
	Rails               []RailSegment    `json:"rails"`
	Connectors          []CurveConnector `json:"connectors"`
	GraphColumnWidth    float64          `json:"graphColumnWidth"`
	SwimlaneRole        SwimlaneRole     `json:"swimlaneRole"`
	SwimlaneColumnID    string           `json:"swimlaneColumnId"`
	SwimlaneSubLane     int              `json:"swimlaneSubLane"`
	SwimlaneBranchLabel string           `json:"swimlaneBranchLabel"`
}

type StashEntry struct {
	Selector     string `json:"selector"`
	Hash         string `json:"hash"`
	ShortHash    string `json:"shortHash"`
	BaseHash     string `json:"baseHash"`
	Summary      string `json:"summary"`
	RelativeTime string `json:"relativeTime"`
}

type WorktreeItem struct {
	Path       string `json:"path"`
	Name       string `json:"name"`
	HeadSha    string `json:"headSha"`
	ShortSha   string `json:"shortSha"`
	Branch     string `json:"branch"`
	IsMain     bool   `json:"isMain"`
	IsCurrent  bool   `json:"isCurrent"`
	IsDetached bool   `json:"isDetached"`
	IsLocked   bool   `json:"isLocked"`
	IsPrunable bool   `json:"isPrunable"`
}

type RemoteWebInfo struct {
	HasWebURL    bool   `json:"hasWebUrl"`
	Provider     string `json:"provider"`
	ProviderName string `json:"providerName"`
	WebBaseURL   string `json:"webBaseUrl"`
}

type RepoSnapshot struct {
	RepoPath        string             `json:"repoPath"`
	RepoName        string             `json:"repoName"`
	Head            HeadInfo           `json:"head"`
	RemoteDefault   string             `json:"remoteDefault"`
	RemoteWeb       RemoteWebInfo      `json:"remoteWeb"`
	Release         ReleaseInfo        `json:"release"`
	Workspace       WorkspaceHealth    `json:"workspace"`
	Operation       OperationState     `json:"operation"`
	Branches        []BranchHealthItem `json:"branches"`
	Stashes         []StashEntry       `json:"stashes"`
	Worktrees       []WorktreeItem     `json:"worktrees"`
	Remotes         []string           `json:"remotes"`
	Commits         []CommitNode       `json:"commits"`
	SwimlaneColumns []SwimlaneColumn   `json:"swimlaneColumns"`
	MaxGraphWidth   float64            `json:"maxGraphWidth"`
}

type CommitFileStat struct {
	FilePath   string `json:"filePath"`
	Additions  int    `json:"additions"`
	Deletions  int    `json:"deletions"`
	IsBinary   bool   `json:"isBinary"`
	RawSummary string `json:"rawSummary"`
	ChangePill string `json:"changePill"`
}

type CommitDetails struct {
	Hash        string           `json:"hash"`
	ShortHash   string           `json:"shortHash"`
	Author      string           `json:"author"`
	DateText    string           `json:"dateText"`
	FullMessage string           `json:"fullMessage"`
	StatSummary string           `json:"statSummary"`
	Files       []CommitFileStat `json:"files"`
}

type DiffLineKind string

const (
	DiffContext  DiffLineKind = "context"
	DiffHeader   DiffLineKind = "header"
	DiffHunk     DiffLineKind = "hunk"
	DiffAddition DiffLineKind = "addition"
	DiffDeletion DiffLineKind = "deletion"
)

type DiffLineItem struct {
	Text string       `json:"text"`
	Kind DiffLineKind `json:"kind"`
}

type DiffHunkLine struct {
	Index     int          `json:"index"`
	Kind      DiffLineKind `json:"kind"`
	Prefix    string       `json:"prefix"`
	Content   string       `json:"content"`
	OldLineNo int          `json:"oldLineNo"`
	NewLineNo int          `json:"newLineNo"`
}

type StagingHunk struct {
	Index    int            `json:"index"`
	Header   string         `json:"header"`
	OldStart int            `json:"oldStart"`
	OldLines int            `json:"oldLines"`
	NewStart int            `json:"newStart"`
	NewLines int            `json:"newLines"`
	RawPatch string         `json:"rawPatch"`
	Lines    []DiffHunkLine `json:"lines"`
}

type WorkingFileDiff struct {
	FilePath    string        `json:"filePath"`
	Staged      bool          `json:"staged"`
	IsBinary    bool          `json:"isBinary"`
	IsUntracked bool          `json:"isUntracked"`
	Hunks       []StagingHunk `json:"hunks"`
}

type ConflictBlock struct {
	Index       int      `json:"index"`
	StartLine   int      `json:"startLine"`
	OursLines   []string `json:"oursLines"`
	TheirsLines []string `json:"theirsLines"`
}

type ConflictFileDetails struct {
	FilePath       string          `json:"filePath"`
	OursLabel      string          `json:"oursLabel"`
	TheirsLabel    string          `json:"theirsLabel"`
	OursContent    string          `json:"oursContent"`
	TheirsContent  string          `json:"theirsContent"`
	WorkingContent string          `json:"workingContent"`
	ConflictCount  int             `json:"conflictCount"`
	Blocks         []ConflictBlock `json:"blocks"`
}

type RebaseAction string

const (
	RebasePick   RebaseAction = "pick"
	RebaseReword RebaseAction = "reword"
	RebaseSquash RebaseAction = "squash"
	RebaseFixup  RebaseAction = "fixup"
	RebaseDrop   RebaseAction = "drop"
)

type RebaseTodoEntry struct {
	Hash       string       `json:"hash"`
	ShortHash  string       `json:"shortHash"`
	Subject    string       `json:"subject"`
	Message    string       `json:"message"`
	Author     string       `json:"author"`
	IsPushed   bool         `json:"isPushed"`
	Action     RebaseAction `json:"action"`
	NewMessage string       `json:"newMessage"`
}

type RebasePlanInfo struct {
	BaseSha       string            `json:"baseSha"`
	BaseShortSha  string            `json:"baseShortSha"`
	BaseSubject   string            `json:"baseSubject"`
	ContainsMerge bool              `json:"containsMerge"`
	HasPushed     bool              `json:"hasPushed"`
	Entries       []RebaseTodoEntry `json:"entries"`
}

type BlameLine struct {
	LineNo       int    `json:"lineNo"`
	Hash         string `json:"hash"`
	ShortHash    string `json:"shortHash"`
	Author       string `json:"author"`
	DateText     string `json:"dateText"`
	Summary      string `json:"summary"`
	Content      string `json:"content"`
	IsGroupStart bool   `json:"isGroupStart"`
}

type CommandLogEntry struct {
	TimeText      string `json:"timeText"`
	CommandText   string `json:"commandText"`
	ExitCode      int    `json:"exitCode"`
	DurationMs    int64  `json:"durationMs"`
	ErrorPreview  string `json:"errorPreview"`
	StatusSummary string `json:"statusSummary"`
	IsError       bool   `json:"isError"`
}

type ScriptCategory string

const (
	ScriptTest     ScriptCategory = "test"
	ScriptDevDebug ScriptCategory = "devDebug"
	ScriptBuild    ScriptCategory = "build"
	ScriptUtility  ScriptCategory = "utility"
)

type RepoScript struct {
	Name           string         `json:"name"`
	Category       ScriptCategory `json:"category"`
	CategoryLabel  string         `json:"categoryLabel"`
	SourceFile     string         `json:"sourceFile"`
	Executable     string         `json:"executable"`
	Arguments      []string       `json:"arguments"`
	DisplayCommand string         `json:"displayCommand"`
}

type TurnPhase string

const (
	TurnIdle      TurnPhase = "idle"
	TurnRunning   TurnPhase = "running"
	TurnCompleted TurnPhase = "completed"
	TurnWarning   TurnPhase = "warning"
	TurnError     TurnPhase = "error"
)

// ProgressPhase represents the progress phase of a Git operation
type ProgressPhase string

const (
	ProgressIdle          ProgressPhase = "idle"
	ProgressRunning       ProgressPhase = "running"
	ProgressCompleted     ProgressPhase = "completed"
	ProgressFailed        ProgressPhase = "failed"
	ProgressAborted       ProgressPhase = "aborted"
)

type TurnResult struct {
	Ok           bool         `json:"ok"`
	Phase        TurnPhase    `json:"phase"`
	ProgressPhase ProgressPhase `json:"progressPhase"`
	Summary      string       `json:"summary"`
	Detail       string       `json:"detail"`
}

type ActionResult struct {
	Ok      bool   `json:"ok"`
	Message string `json:"message"`
	Command string `json:"command"`
}

type AppSettings struct {
	RecentRepositories   []string `json:"recentRepositories"`
	CommitDepthLimit     int      `json:"commitDepthLimit"`
	LastOpenedRepository string   `json:"lastOpenedRepository"`
	ThemeMode            string   `json:"themeMode"`
	DefaultGraphMode     string   `json:"defaultGraphMode"`
	AnimationsEnabled    bool     `json:"animationsEnabled"`
}

type ScriptOutputEvent struct {
	Text    string `json:"text"`
	IsError bool   `json:"isError"`
}

type ScriptStatusEvent struct {
	Running    bool   `json:"running"`
	StatusText string `json:"statusText"`
	ExitCode   int    `json:"exitCode"`
	DurationMs int64  `json:"durationMs"`
}

type StartupPayload struct {
	InitialRepoPath string      `json:"initialRepoPath"`
	CandidatePath   string      `json:"candidatePath"`
	Settings        AppSettings `json:"settings"`
}
