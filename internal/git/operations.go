package git

import (
	"context"
	"gitgraph/internal/models"
)

// OperationType enumerates all Git operation types supported by GitShow
type OperationType string

const (
	Checkout        OperationType = "checkout"
	CreateBranch    OperationType = "create_branch"
	DeleteBranch    OperationType = "delete_branch"
	Merge           OperationType = "merge"
	Rebase          OperationType = "rebase"
	Revert          OperationType = "revert"
	CherryPick      OperationType = "cherry_pick"
	Tag             OperationType = "tag"
	Push            OperationType = "push"
	ForcePush       OperationType = "force_push"
	Fetch           OperationType = "fetch"
	Pull            OperationType = "pull"
	Stage           OperationType = "stage"
	Unstage         OperationType = "unstage"
	Discard         OperationType = "discard"
	ConflictResolution OperationType = "conflict_resolution"
)

// OperationStatus enumerates the possible statuses of a Git operation
type OperationStatus string

const (
	OperationStatusPending    OperationStatus = "pending"
	OperationStatusInProgress OperationStatus = "in_progress"
	OperationStatusCompleted  OperationStatus = "completed"
	OperationStatusFailed     OperationStatus = "failed"
	OperationStatusAborted    OperationStatus = "aborted"
)

// ProgressInfo contains progress information for a Git operation
type ProgressInfo struct {
	CurrentStep              int    `json:"currentStep"`
	TotalSteps               int    `json:"totalSteps"`
	StepDescription          string `json:"stepDescription"`
	EstimatedTimeRemaining   int64  `json:"estimatedTimeRemaining"`
}

// GitOperation defines the interface for Git operations
type GitOperation interface {
	Execute(ctx context.Context, repoPath string) (models.ActionResult, error)
	GetProgress() ProgressInfo
	GetOperationType() OperationType
}