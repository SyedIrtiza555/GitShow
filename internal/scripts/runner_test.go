package scripts

import (
	"strings"
	"testing"
)

func TestCollapseCarriageReturn(t *testing.T) {
	if got := collapseCarriageReturn("plain output"); got != "plain output" {
		t.Fatalf("expected unchanged line, got %q", got)
	}
	if got := collapseCarriageReturn("10%\r50%\r100% done"); got != "100% done" {
		t.Fatalf("expected final CR segment, got %q", got)
	}
	if got := collapseCarriageReturn("trailing cr\r"); got != "trailing cr" {
		t.Fatalf("expected trailing CR stripped cleanly, got %q", got)
	}
}

func TestBuildTerminalEnv(t *testing.T) {
	env := buildTerminalEnv([]string{"PATH=/usr/bin"})
	joined := strings.Join(env, "\n")
	if !strings.Contains(joined, "FORCE_COLOR=1") {
		t.Fatalf("expected FORCE_COLOR=1 when NO_COLOR is absent: %v", env)
	}
	if !strings.Contains(joined, "PYTHONIOENCODING=utf-8") {
		t.Fatalf("expected PYTHONIOENCODING=utf-8: %v", env)
	}

	noColorEnv := buildTerminalEnv([]string{"NO_COLOR=1"})
	for _, kv := range noColorEnv {
		if strings.HasPrefix(kv, "FORCE_COLOR=") {
			t.Fatalf("expected FORCE_COLOR to be omitted when NO_COLOR is set: %v", noColorEnv)
		}
	}
}
