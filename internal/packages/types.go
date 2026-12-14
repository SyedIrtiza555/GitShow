package packages

type PackageItem struct {
	Name             string `json:"name"`
	Id               string `json:"id"`
	Version          string `json:"version"`
	AvailableVersion string `json:"availableVersion,omitempty"`
	Manager          string `json:"manager"`
	Scope            string `json:"scope"`
	Category         string `json:"category"`
	Location         string `json:"location,omitempty"`
	Summary          string `json:"summary,omitempty"`
	Installed        bool   `json:"installed,omitempty"`
}

type ManagerInfo struct {
	Id         string `json:"id"`
	Name       string `json:"name"`
	Available  bool   `json:"available"`
	Enabled    bool   `json:"enabled"`
	Version    string `json:"version"`
	Scope      string `json:"scope"`
	BinaryPath string `json:"binaryPath"`
}

type BackupEntry struct {
	Name      string `json:"name"`
	SizeBytes int64  `json:"sizeBytes"`
	Timestamp string `json:"timestamp"`
}

type PackageSettings struct {
	SchemaVersion              int             `json:"schemaVersion"`
	DefaultScopeFilter         string          `json:"defaultScopeFilter"`
	DefaultCategoryFilter      string          `json:"defaultCategoryFilter"`
	ConfirmMutatingActions     bool            `json:"confirmMutatingActions"`
	DryRunMode                 bool            `json:"dryRunMode"`
	ScanWingetApps             bool            `json:"scanWingetApps"`
	HideSystemRedistributables bool            `json:"hideSystemRedistributables"`
	WingetMaxItems             int             `json:"wingetMaxItems"`
	CacheStartupScan           bool            `json:"cacheStartupScan"`
	LogActionHistory           bool            `json:"logActionHistory"`
	AutoRefreshPath            bool            `json:"autoRefreshPath"`
	MaxBackups                 int             `json:"maxBackups"`
	PinnedPackages             []string        `json:"pinnedPackages"`
	HiddenPackages             []string        `json:"hiddenPackages"`
	EnabledProviders           map[string]bool `json:"enabledProviders"`
}

type PackageSnapshot struct {
	GeneratedAt string           `json:"generatedAt"`
	DataDir     string           `json:"dataDir"`
	Settings    *PackageSettings `json:"settings"`
	Managers    []ManagerInfo    `json:"managers"`
	Packages    []PackageItem    `json:"packages"`
	Discovery   []PackageItem    `json:"discovery"`
	History     []string         `json:"history"`
	Backups     []BackupEntry    `json:"backups"`
}

type ActionRequest struct {
	Action   string `json:"action"`
	Manager  string `json:"manager"`
	Id       string `json:"id"`
	Name     string `json:"name"`
	Location string `json:"location"`
}

type ActionResult struct {
	Ok      bool             `json:"ok"`
	Outcome string           `json:"outcome"`
	Command string           `json:"command"`
	Output  string           `json:"output"`
	State   *PackageSnapshot `json:"state,omitempty"`
}

type ShadowedBinary struct {
	Binary     string   `json:"binary"`
	ActivePath string   `json:"activePath"`
	Shadowed   []string `json:"shadowed"`
}

type MissingBinDir struct {
	Manager      string `json:"manager"`
	ExpectedPath string `json:"expectedPath"`
	ToolCount    int    `json:"toolCount"`
}

type DoctorReport struct {
	CheckedAt      string           `json:"checkedAt"`
	TotalPathDirs  int              `json:"totalPathDirs"`
	DeadPathDirs   []string         `json:"deadPathDirs"`
	DuplicateDirs  []string         `json:"duplicateDirs"`
	MissingBinDirs []MissingBinDir  `json:"missingBinDirs"`
	ShadowedBins   []ShadowedBinary `json:"shadowedBins"`
}

type CatalogProvider struct {
	Id              string `json:"id"`
	Name            string `json:"name"`
	Binary          string `json:"binary"`
	DefaultScope    string `json:"defaultScope"`
	DefaultCategory string `json:"defaultCategory"`
	SupportsSearch  bool   `json:"supportsSearch"`
	InstallCmd      string `json:"installCmd"`
	RemoveCmd       string `json:"removeCmd"`
	UpdateCmd       string `json:"updateCmd"`
}

type CatalogDiscoveryItem struct {
	Name     string `json:"name"`
	Id       string `json:"id"`
	Manager  string `json:"manager"`
	Scope    string `json:"scope"`
	Category string `json:"category"`
	CheckBin string `json:"checkBin"`
	Summary  string `json:"summary"`
}

type Catalog struct {
	Providers        []CatalogProvider      `json:"providers"`
	DiscoveryCatalog []CatalogDiscoveryItem `json:"discoveryCatalog"`
}
