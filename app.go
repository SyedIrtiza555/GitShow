package main

import (
	"context"
	"fmt"
	"os"
	"strings"

	"github.com/wailsapp/wails/v2/pkg/runtime"

	"gitgraph/internal/agents"
	"gitgraph/internal/assistant"
	"gitgraph/internal/buffmap"
	"gitgraph/internal/git"
	"gitgraph/internal/graph"
	"gitgraph/internal/models"
	"gitgraph/internal/osopen"
	"gitgraph/internal/packages"
	"gitgraph/internal/scripts"
	"gitgraph/internal/store"
)

type App struct {
	ctx              context.Context
	cliArgs          []string
	store            *store.LocalStore
	gitRunner        *git.Runner
	repoService      *git.Service
	scriptDetector   *scripts.Detector
	scriptRunner     *scripts.Runner
	packageService   *packages.Service
	agentService     *agents.Service
	buffService      *buffmap.Service
	assistantService *assistant.Service
}

func NewApp(cliArgs []string) *App {
	localStore := store.NewLocalStore("")
	gitRunner := git.NewRunner()
	layoutEngine := graph.NewLayoutEngine()
	repoService := git.NewService(gitRunner, layoutEngine)
	scriptDetector := scripts.NewDetector()
	scriptRunner := scripts.NewRunner()
	packageService := packages.NewService(localStore.DataDirectory)
	agentService := agents.NewService(localStore.DataDirectory, "")
	buffService := buffmap.NewService("")
	assistantService := assistant.NewService(localStore.DataDirectory, "", buffService)

	return &App{
		cliArgs:          cliArgs,
		store:            localStore,
		gitRunner:        gitRunner,
		repoService:      repoService,
		scriptDetector:   scriptDetector,
		scriptRunner:     scriptRunner,
		packageService:   packageService,
		agentService:     agentService,
		buffService:      buffService,
		assistantService: assistantService,
	}
}

func (a *App) startup(ctx context.Context) {
	a.ctx = ctx

	a.gitRunner.SetCommandListener(func(entry models.CommandLogEntry) {
		if a.ctx != nil {
			runtime.EventsEmit(a.ctx, "git:command", entry)
		}
	})

	a.scriptRunner.SetListeners(
		func(out models.ScriptOutputEvent) {
			if a.ctx != nil {
				runtime.EventsEmit(a.ctx, "script:output", out)
			}
		},
		func(st models.ScriptStatusEvent) {
			if a.ctx != nil {
				runtime.EventsEmit(a.ctx, "script:status", st)
			}
		},
	)

	a.packageService.SetOutputListener(func(chunk string) {
		if a.ctx != nil {
			runtime.EventsEmit(a.ctx, "package:output", chunk)
		}
	})

	a.assistantService.SetStageListener(func(ev assistant.SwarmStageEvent) {
		if a.ctx != nil {
			runtime.EventsEmit(a.ctx, "assistant:stage", ev)
		}
	})
}

func (a *App) shutdown(_ context.Context) {
	a.scriptRunner.StopActive()
	a.packageService.CancelAction()
	a.assistantService.CancelTurn()
}

func (a *App) reqCtx() context.Context {
	if a.ctx != nil {
		return a.ctx
	}
	return context.Background()
}

// --- Bezel-less Frameless Window Controls ---

func (a *App) WindowMinimise() {
	if a.ctx != nil {
		runtime.WindowMinimise(a.ctx)
	}
}

func (a *App) WindowToggleMaximise() bool {
	if a.ctx == nil {
		return false
	}
	runtime.WindowToggleMaximise(a.ctx)
	return runtime.WindowIsMaximised(a.ctx)
}

func (a *App) WindowIsMaximised() bool {
	if a.ctx == nil {
		return false
	}
	return runtime.WindowIsMaximised(a.ctx)
}

func (a *App) WindowClose() {
	if a.ctx != nil {
		runtime.Quit(a.ctx)
	}
}

// --- Startup, Settings & Folder Dialog ---

func (a *App) GetStartupPayload() models.StartupPayload {
	ctx := a.reqCtx()
	settings := a.store.Load()
	cwd, _ := os.Getwd()
	candidate := cwd

	if len(a.cliArgs) > 0 {
		argPath := strings.TrimSpace(strings.Trim(a.cliArgs[0], `"`))
		if argPath != "" && !strings.HasPrefix(argPath, "-") {
			candidate = argPath
			if root := a.repoService.ResolveRepositoryRoot(ctx, argPath); root != "" {
				return models.StartupPayload{
					InitialRepoPath: root,
					CandidatePath:   argPath,
					Settings:        settings,
				}
			}
		}
	}

	if settings.LastOpenedRepository != "" {
		if root := a.repoService.ResolveRepositoryRoot(ctx, settings.LastOpenedRepository); root != "" {
			return models.StartupPayload{
				InitialRepoPath: root,
				CandidatePath:   root,
				Settings:        settings,
			}
		}
	}

	if cwd != "" {
		if root := a.repoService.ResolveRepositoryRoot(ctx, cwd); root != "" {
			return models.StartupPayload{
				InitialRepoPath: root,
				CandidatePath:   cwd,
				Settings:        settings,
			}
		}
	}

	return models.StartupPayload{
		InitialRepoPath: "",
		CandidatePath:   candidate,
		Settings:        settings,
	}
}

func (a *App) PickRepositoryFolder() (string, error) {
	if a.ctx == nil {
		return "", fmt.Errorf("window context not initialized")
	}
	return runtime.OpenDirectoryDialog(a.ctx, runtime.OpenDialogOptions{
		Title: "Select Git Repository",
	})
}

func (a *App) GetSettings() models.AppSettings {
	return a.store.Load()
}

func (a *App) SetCommitDepth(depth int) models.AppSettings {
	settings := a.store.Load()
	if depth == 15 || depth == 30 || depth == 50 || depth == 100 || depth == 0 {
		settings.CommitDepthLimit = depth
		a.store.Save(settings)
	}
	return settings
}

func (a *App) SetThemeMode(mode string) models.AppSettings {
	settings := a.store.Load()
	if mode == "light" || mode == "dark" {
		settings.ThemeMode = mode
		a.store.Save(settings)
	}
	return settings
}

func (a *App) SetDefaultGraphMode(mode string) models.AppSettings {
	settings := a.store.Load()
	if mode == "swimlane" || mode == "compact" {
		settings.DefaultGraphMode = mode
		a.store.Save(settings)
	}
	return settings
}

func (a *App) SetAnimationsEnabled(enabled bool) models.AppSettings {
	settings := a.store.Load()
	settings.AnimationsEnabled = enabled
	a.store.Save(settings)
	return settings
}

func (a *App) RemoveRecentRepository(repoPath string) models.AppSettings {
	return a.store.RemoveRecentRepository(repoPath)
}

func (a *App) SetWindowTitle(repoName string) {
	if a.ctx == nil {
		return
	}
	clean := strings.TrimSpace(repoName)
	if clean == "" || clean == "GitGraph v4" {
		runtime.WindowSetTitle(a.ctx, "GitGraph v4")
		return
	}
	runtime.WindowSetTitle(a.ctx, "GitGraph v4 — "+clean)
}

func (a *App) CopyToClipboard(text string) bool {
	if a.ctx == nil || text == "" {
		return false
	}
	err := runtime.ClipboardSetText(a.ctx, text)
	return err == nil
}

func (a *App) OpenExternalURL(targetURL string) models.ActionResult {
	clean := strings.TrimSpace(targetURL)
	if clean == "" || (!strings.HasPrefix(clean, "https://") && !strings.HasPrefix(clean, "http://")) {
		return models.ActionResult{Ok: false, Message: "Invalid external URL."}
	}
	if a.ctx != nil {
		runtime.BrowserOpenURL(a.ctx, clean)
		return models.ActionResult{Ok: true, Message: "Opened in browser."}
	}
	return models.ActionResult{Ok: false, Message: "Browser runtime unavailable."}
}

func (a *App) OpenCommitOnRemote(info models.RemoteWebInfo, sha string) models.ActionResult {
	u := git.BuildCommitWebURL(info, sha)
	if u == "" {
		return models.ActionResult{Ok: false, Message: "No remote web URL available for this repository."}
	}
	return a.OpenExternalURL(u)
}

func (a *App) OpenBranchPROnRemote(info models.RemoteWebInfo, branchName string) models.ActionResult {
	u := git.BuildBranchPRWebURL(info, branchName)
	if u == "" {
		return models.ActionResult{Ok: false, Message: "No remote web URL available for Pull Request."}
	}
	return a.OpenExternalURL(u)
}

// --- Repository Snapshot & Inspector ---

func (a *App) OpenRepository(folderPath string, depthLimit int) (*models.RepoSnapshot, error) {
	ctx := a.reqCtx()
	root := a.repoService.ResolveRepositoryRoot(ctx, folderPath)
	if root == "" {
		return nil, fmt.Errorf("'%s' is not a Git repository", folderPath)
	}
	settings := a.store.Load()
	a.store.RecordOpenedRepository(root, &settings)

	snap, err := a.repoService.LoadSnapshot(ctx, root, depthLimit)
	if err != nil {
		return nil, err
	}
	a.SetWindowTitle(snap.RepoName)
	return &snap, nil
}

func (a *App) RefreshRepository(repoPath string, depthLimit int) (*models.RepoSnapshot, error) {
	snap, err := a.repoService.LoadSnapshot(a.reqCtx(), repoPath, depthLimit)
	if err != nil {
		return nil, err
	}
	return &snap, nil
}

func (a *App) InitializeRepository(folderPath string) models.ActionResult {
	return a.repoService.InitializeRepository(a.reqCtx(), folderPath)
}

func (a *App) GetCommitDetails(repoPath, commitHash string) (*models.CommitDetails, error) {
	return a.repoService.GetCommitDetails(a.reqCtx(), repoPath, commitHash)
}

func (a *App) GetCommitDiff(repoPath, commitHash string, maxLines int) []models.DiffLineItem {
	return a.repoService.GetCommitDiff(a.reqCtx(), repoPath, commitHash, maxLines)
}

func (a *App) GetStashDiff(repoPath, selector string, maxLines int) []models.DiffLineItem {
	return a.repoService.GetStashDiff(a.reqCtx(), repoPath, selector, maxLines)
}

func (a *App) GetHeadCommitMessage(repoPath string) string {
	return a.repoService.GetHeadCommitMessage(a.reqCtx(), repoPath)
}

func (a *App) GetFileHistoryHashes(repoPath, filePath string) []string {
	return a.repoService.GetFileHistoryHashes(a.reqCtx(), repoPath, filePath)
}

func (a *App) GetFileBlame(repoPath, rev, filePath string) ([]models.BlameLine, error) {
	return a.repoService.GetFileBlame(a.reqCtx(), repoPath, rev, filePath)
}

// --- Workflows & Staging ---

func (a *App) FetchAndPrune(repoPath string) models.TurnResult {
	return a.repoService.FetchAndPrune(a.reqCtx(), repoPath)
}

func (a *App) PullFastForward(repoPath string) models.TurnResult {
	return a.repoService.PullFastForward(a.reqCtx(), repoPath)
}

func (a *App) StageAllAndCommit(repoPath, commitMessage string, amend bool) models.TurnResult {
	return a.repoService.StageAllAndCommit(a.reqCtx(), repoPath, commitMessage, amend)
}

func (a *App) CommitStaged(repoPath, commitMessage string, amend bool) models.TurnResult {
	return a.repoService.CommitStaged(a.reqCtx(), repoPath, commitMessage, amend)
}

func (a *App) PushCurrentBranch(repoPath string, currentBranch *models.BranchHealthItem) models.TurnResult {
	return a.repoService.PushCurrentBranch(a.reqCtx(), repoPath, currentBranch)
}

func (a *App) ForcePushWithLease(repoPath string) models.TurnResult {
	return a.repoService.ForcePushWithLease(a.reqCtx(), repoPath)
}

func (a *App) StageFiles(repoPath string, paths []string) models.ActionResult {
	return a.repoService.StageFiles(a.reqCtx(), repoPath, paths)
}

func (a *App) UnstageFiles(repoPath string, paths []string) models.ActionResult {
	return a.repoService.UnstageFiles(a.reqCtx(), repoPath, paths)
}

func (a *App) StageAll(repoPath string) models.ActionResult {
	return a.repoService.StageAll(a.reqCtx(), repoPath)
}

func (a *App) UnstageAll(repoPath string) models.ActionResult {
	return a.repoService.UnstageAll(a.reqCtx(), repoPath)
}

func (a *App) DiscardFiles(repoPath string, trackedPaths, untrackedPaths []string) models.ActionResult {
	return a.repoService.DiscardFiles(a.reqCtx(), repoPath, trackedPaths, untrackedPaths)
}

func (a *App) GetWorkingFileDiff(repoPath, filePath string, staged, isUntracked bool) models.WorkingFileDiff {
	return a.repoService.GetWorkingFileDiff(a.reqCtx(), repoPath, filePath, staged, isUntracked)
}

func (a *App) ApplyHunkPatch(repoPath, rawPatch string, reverse bool) models.ActionResult {
	return a.repoService.ApplyHunkPatch(a.reqCtx(), repoPath, rawPatch, reverse)
}

func (a *App) ApplyLinePatch(repoPath, filePath string, hunk models.StagingHunk, selectedLineIndices []int, reverse bool) models.ActionResult {
	return a.repoService.ApplyLinePatch(a.reqCtx(), repoPath, filePath, hunk, selectedLineIndices, reverse)
}

// --- Conflicts, Stashes, Worktrees & Rebase ---

func (a *App) GetConflictDetails(repoPath, filePath string) (*models.ConflictFileDetails, error) {
	return a.repoService.GetConflictDetails(a.reqCtx(), repoPath, filePath)
}

func (a *App) ResolveConflictFile(repoPath, filePath, strategy string) models.ActionResult {
	return a.repoService.ResolveConflictFile(a.reqCtx(), repoPath, filePath, strategy)
}

func (a *App) ContinueActiveOperation(repoPath string) models.ActionResult {
	return a.repoService.ContinueActiveOperation(a.reqCtx(), repoPath)
}

func (a *App) StashSave(repoPath, message string, includeUntracked bool) models.ActionResult {
	return a.repoService.StashSave(a.reqCtx(), repoPath, message, includeUntracked)
}

func (a *App) StashApply(repoPath, selector string, pop bool) models.ActionResult {
	return a.repoService.StashApply(a.reqCtx(), repoPath, selector, pop)
}

func (a *App) StashDrop(repoPath, selector string) models.ActionResult {
	return a.repoService.StashDrop(a.reqCtx(), repoPath, selector)
}

func (a *App) AddWorktree(repoPath, folderPath, branchName string, createBranch bool) models.ActionResult {
	return a.repoService.AddWorktree(a.reqCtx(), repoPath, folderPath, branchName, createBranch)
}

func (a *App) RemoveWorktree(repoPath, folderPath string, force bool) models.ActionResult {
	return a.repoService.RemoveWorktree(a.reqCtx(), repoPath, folderPath, force)
}

func (a *App) PruneWorktrees(repoPath string) models.ActionResult {
	return a.repoService.PruneWorktrees(a.reqCtx(), repoPath)
}

func (a *App) PrepareInteractiveRebase(repoPath, baseSha string) (*models.RebasePlanInfo, error) {
	return a.repoService.PrepareInteractiveRebase(a.reqCtx(), repoPath, baseSha)
}

func (a *App) ExecuteInteractiveRebase(repoPath, baseSha string, entries []models.RebaseTodoEntry) models.ActionResult {
	return a.repoService.ExecuteInteractiveRebase(a.reqCtx(), repoPath, baseSha, entries)
}

func (a *App) MoveBranch(repoPath, branchName, targetSha, resetMode string) models.ActionResult {
	return a.repoService.MoveBranch(a.reqCtx(), repoPath, branchName, targetSha, resetMode)
}

// --- Git Mutations ---

func (a *App) Checkout(repoPath, targetRefOrSha string) models.ActionResult {
	return a.repoService.Checkout(a.reqCtx(), repoPath, targetRefOrSha)
}

func (a *App) CreateBranch(repoPath, branchName, startPoint string, checkout bool) models.ActionResult {
	return a.repoService.CreateBranch(a.reqCtx(), repoPath, branchName, startPoint, checkout)
}

func (a *App) RenameBranch(repoPath, oldName, newName string) models.ActionResult {
	return a.repoService.RenameBranch(a.reqCtx(), repoPath, oldName, newName)
}

func (a *App) DeleteLocalBranch(repoPath, branchName string, force bool) models.ActionResult {
	return a.repoService.DeleteLocalBranch(a.reqCtx(), repoPath, branchName, force)
}

func (a *App) DeleteRemoteBranch(repoPath, remoteRef string) models.ActionResult {
	return a.repoService.DeleteRemoteBranch(a.reqCtx(), repoPath, remoteRef)
}

func (a *App) MergeBranch(repoPath, sourceRef string, noFastForward bool) models.ActionResult {
	return a.repoService.MergeBranch(a.reqCtx(), repoPath, sourceRef, noFastForward)
}

func (a *App) RebaseOnto(repoPath, targetRef string) models.ActionResult {
	return a.repoService.RebaseOnto(a.reqCtx(), repoPath, targetRef)
}

func (a *App) ResetBranch(repoPath, targetSha, mode string) models.ActionResult {
	return a.repoService.ResetBranch(a.reqCtx(), repoPath, targetSha, mode)
}

func (a *App) RevertCommit(repoPath, targetSha string, isMergeCommit, noCommit bool) models.ActionResult {
	return a.repoService.RevertCommit(a.reqCtx(), repoPath, targetSha, isMergeCommit, noCommit)
}

func (a *App) CherryPick(repoPath, targetSha string, noCommit bool) models.ActionResult {
	return a.repoService.CherryPick(a.reqCtx(), repoPath, targetSha, noCommit)
}

func (a *App) CreateTag(repoPath, tagName, targetSha, message string, pushToRemote bool) models.ActionResult {
	return a.repoService.CreateTag(a.reqCtx(), repoPath, tagName, targetSha, message, pushToRemote)
}

func (a *App) PushTag(repoPath, tagName string) models.ActionResult {
	return a.repoService.PushTag(a.reqCtx(), repoPath, tagName)
}

func (a *App) DeleteTag(repoPath, tagName string, deleteRemote bool) models.ActionResult {
	return a.repoService.DeleteTag(a.reqCtx(), repoPath, tagName, deleteRemote)
}

func (a *App) AbortActiveOperation(repoPath string) models.ActionResult {
	return a.repoService.AbortActiveOperation(a.reqCtx(), repoPath)
}

// --- Repo Script Runner & OS Hand-offs ---

func (a *App) DetectRepoScripts(repoPath string) []models.RepoScript {
	return a.scriptDetector.DetectScripts(repoPath)
}

func (a *App) RunRepoScript(repoPath string, script models.RepoScript) int {
	return a.scriptRunner.RunScript(repoPath, script)
}

func (a *App) StopRepoScript() {
	a.scriptRunner.StopActive()
}

func (a *App) OpenInExplorer(repoRoot, relOrAbsPath string) models.ActionResult {
	return osopen.OpenInExplorer(repoRoot, relOrAbsPath)
}

func (a *App) OpenInTerminal(repoRoot, relOrAbsPath string) models.ActionResult {
	return osopen.OpenInTerminal(repoRoot, relOrAbsPath)
}

func (a *App) OpenInVSCode(repoRoot, relOrAbsPath string) models.ActionResult {
	return osopen.OpenInVSCode(repoRoot, relOrAbsPath)
}

func (a *App) BootstrapVSCode(repoRoot string) models.ActionResult {
	return osopen.BootstrapVSCode(repoRoot)
}

// --- Use Case 4: Machine & Runtime (Package Manager + PATH Doctor) ---

func (a *App) GetPackageState(rescan bool) (*packages.PackageSnapshot, error) {
	return a.packageService.GetState(rescan)
}

func (a *App) SavePackageSettings(next packages.PackageSettings) (*packages.PackageSnapshot, error) {
	return a.packageService.SaveSettings(next)
}

func (a *App) ResetPackageSettings() (*packages.PackageSnapshot, error) {
	return a.packageService.ResetSettings()
}

func (a *App) RestorePackageBackup(backupName string) (*packages.PackageSnapshot, error) {
	return a.packageService.RestoreBackup(backupName)
}

func (a *App) RefreshSystemPath() (*packages.PackageSnapshot, error) {
	return a.packageService.RefreshPath()
}

func (a *App) RunPackageAction(req packages.ActionRequest) (*packages.ActionResult, error) {
	return a.packageService.RunAction(req)
}

func (a *App) CancelPackageAction() bool {
	return a.packageService.CancelAction()
}

func (a *App) RunPathDoctor() (*packages.DoctorReport, error) {
	return a.packageService.RunDoctor()
}

func (a *App) SearchPackages(query, manager string) ([]packages.PackageItem, error) {
	return a.packageService.SearchPackages(query, manager)
}

// --- Use Case 3: AI Harnesses (Agent Atlas + Zero-Token Junction Sync) ---

func (a *App) ScanAgents() ([]agents.AgentProfile, error) {
	return a.agentService.ScanAgents()
}

func (a *App) ReadAgentSpecFile(path string) (string, error) {
	return a.agentService.ReadSpecFile(path)
}

func (a *App) WriteAgentSpecFile(path, content string, createBackup, allowProtected bool) (string, error) {
	return a.agentService.WriteSpecFile(path, content, createBackup, allowProtected)
}

func (a *App) ToggleAgentSpecItem(path string) (string, error) {
	return a.agentService.ToggleSpecItem(path)
}

func (a *App) SyncSkillJunction(sourcePath, skillName string, targetAgentIDs []string, dryRun bool) (*agents.JunctionSyncResult, error) {
	return a.agentService.SyncSkillJunction(sourcePath, skillName, targetAgentIDs, dryRun)
}

func (a *App) CollectAgentContextBundle(agentID string, maxCharsPerFile int) (string, error) {
	return a.agentService.CollectAgentContextBundle(agentID, maxCharsPerFile)
}

// --- Use Case 2: Context & Specs (Buff Low-Token Map & Context Packer) ---

func (a *App) ScanBuffWorkspace(repoPath string) (*buffmap.BuffWorkspaceDetail, error) {
	return a.buffService.ScanWorkspace(repoPath)
}

func (a *App) InitBuffWorkspace(repoPath, projectName, goal string) (*buffmap.BuffWorkspaceDetail, error) {
	return a.buffService.InitWorkspace(repoPath, projectName, goal)
}

func (a *App) SaveBuffWorkspaceFile(repoPath, relPath, content string) (string, error) {
	return a.buffService.SaveBuffFile(repoPath, relPath, content)
}

func (a *App) BuildBuffContextPack(repoPath, specID string) (string, error) {
	return a.buffService.BuildChunkContextPack(repoPath, specID)
}

func (a *App) GetGlobalBuffProfile() (*buffmap.GlobalBuffProfile, error) {
	return a.buffService.GetGlobalProfile()
}

func (a *App) SaveGlobalBuffProfile(fileName, content string) (string, error) {
	return a.buffService.SaveGlobalProfile(fileName, content)
}

// --- Phase 2: Buff-Native Deep-Analyzer & Diversified Swarm Planner ---

func (a *App) GetAssistantConfig() assistant.ProviderConfig {
	return a.assistantService.GetConfig()
}

func (a *App) SaveAssistantConfig(next assistant.ProviderConfig) (assistant.ProviderConfig, error) {
	return a.assistantService.SaveConfig(next)
}

func (a *App) FetchAssistantModels() ([]assistant.ModelOption, error) {
	return a.assistantService.FetchModels()
}

func (a *App) RunAssistantTurn(req assistant.TurnRequest) (*assistant.TurnResponse, error) {
	return a.assistantService.RunTurn(req)
}

func (a *App) CancelAssistantTurn() bool {
	return a.assistantService.CancelTurn()
}
