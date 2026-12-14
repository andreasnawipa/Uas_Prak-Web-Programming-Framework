package audit_test

import (
	"context"
	"testing"

	"trustguard/backend/internal/concepts/audit"
	"trustguard/backend/internal/platform"
	"trustguard/backend/internal/testdb"
)

var (
	ctx  = context.Background()
	page = platform.Page{Number: 1, Size: 10}
)

func setup(t *testing.T) *audit.Service {
	s := audit.New(testdb.Open(t))
	for _, a := range []string{"RULE_CREATED", "RULE_DELETED"} {
		if err := s.Record(ctx, "admin", "127.0.0.1", a, "DetectionRule", "r1", map[string]any{"name": "x"}); err != nil {
			t.Fatal(err)
		}
	}
	return s
}

func TestRecordAndList(t *testing.T) {
	_, total, err := setup(t).List(ctx, "", "", nil, page)
	if err != nil || total != 2 {
		t.Fatal(total, err)
	}
}

func TestFilterByAction(t *testing.T) {
	items, total, err := setup(t).List(ctx, "RULE_DELETED", "", nil, page)
	if err != nil || total != 1 || items[0].Action != "RULE_DELETED" {
		t.Fatal(items, err)
	}
}

func TestActionsAreDistinct(t *testing.T) {
	a, err := setup(t).Actions(ctx)
	if err != nil || len(a) != 2 {
		t.Fatal(a, err)
	}
}

func TestRequiresAdmin(t *testing.T) {
	if setup(t).Record(ctx, "", "", "X", "Y", "", nil) == nil {
		t.Fatal("tanpa admin harus ditolak")
	}
}

func TestEmptyTargetStoredAsNull(t *testing.T) {
	s := setup(t)
	if err := s.Record(ctx, "admin", "", "OTHER", "User", "", nil); err != nil {
		t.Fatal(err)
	}
	items, _, err := s.List(ctx, "OTHER", "", nil, page)
	if err != nil || items[0].TargetID != nil || items[0].IpAddress != nil {
		t.Fatal(items, err)
	}
}
