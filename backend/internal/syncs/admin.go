package syncs

import (
	"context"
	"log/slog"
	"slices"
	"time"

	"trustguard/backend/internal/concepts/accounts"
	"trustguard/backend/internal/concepts/categories"
	"trustguard/backend/internal/concepts/practice"
	"trustguard/backend/internal/concepts/reporting"
	"trustguard/backend/internal/concepts/rewards"
	"trustguard/backend/internal/concepts/scanning"
	"trustguard/backend/internal/platform"
)

type Actor struct{ ID, IP string }

// log: setiap tindakan admin dicatat. Kegagalan mencatat tidak membatalkan aksi utama.
func (a *App) log(ctx context.Context, by Actor, action, target, id string, details map[string]any) {
	if err := a.Audit.Record(ctx, by.ID, by.IP, action, target, id, details); err != nil {
		slog.Error("gagal mencatat tindakan admin", "error", err)
	}
}

func (a *App) CreateRule(ctx context.Context, by Actor, in scanning.RuleInput) (scanning.RuleRow, error) {
	r, err := a.Scanning.CreateRule(ctx, in)
	if err == nil {
		a.log(ctx, by, "RULE_CREATED", "DetectionRule", r.ID, map[string]any{"name": r.Name})
	}
	return r, err
}

func (a *App) UpdateRule(ctx context.Context, by Actor, id string, in scanning.RuleInput) (scanning.RuleRow, error) {
	r, err := a.Scanning.UpdateRule(ctx, id, in)
	if err == nil {
		action := "RULE_UPDATED"
		if in.Name == "" && r.IsActive {
			action = "RULE_ENABLED"
		} else if in.Name == "" {
			action = "RULE_DISABLED"
		}
		a.log(ctx, by, action, "DetectionRule", id, map[string]any{"name": r.Name})
	}
	return r, err
}

func (a *App) DeleteRule(ctx context.Context, by Actor, id string) error {
	r, err := a.Scanning.Rule(ctx, id)
	if err != nil {
		return err
	}
	if err := a.Scanning.DeleteRule(ctx, id); err != nil {
		return err
	}
	a.log(ctx, by, "RULE_DELETED", "DetectionRule", id, map[string]any{"name": r.Name})
	return nil
}

type AdminCategory struct {
	categories.Category
	Count map[string]int64 `json:"_count"`
}

func (a *App) AdminCategories(ctx context.Context) ([]AdminCategory, error) {
	list, err := a.Categories.List(ctx)
	if err != nil {
		return nil, err
	}
	reports, err := a.Reporting.CountByCategory(ctx)
	if err != nil {
		return nil, err
	}
	scenarios, err := a.Practice.CountByCategory(ctx)
	out := []AdminCategory{}
	for _, c := range list {
		out = append(out, AdminCategory{c, map[string]int64{"reports": reports[c.ID], "scenarios": scenarios[c.ID]}})
	}
	return out, err
}

func (a *App) SaveCategory(ctx context.Context, by Actor, id string, in categories.Input) (categories.Category, error) {
	var c categories.Category
	var err error
	action := "CATEGORY_UPDATED"
	if id == "" {
		action = "CATEGORY_CREATED"
		c, err = a.Categories.Create(ctx, in)
	} else {
		c, err = a.Categories.Update(ctx, id, in)
	}
	if err == nil {
		a.log(ctx, by, action, "ScamCategory", c.ID, map[string]any{"name": c.Name, "isActive": c.IsActive})
	}
	return c, err
}

// DeleteCategory requires: kategori tidak dipakai laporan atau skenario.
func (a *App) DeleteCategory(ctx context.Context, by Actor, id string) error {
	c, err := a.Categories.Get(ctx, id)
	if err != nil {
		return err
	}
	reports, err := a.Reporting.CountByCategory(ctx)
	if err != nil {
		return err
	}
	scenarios, err := a.Practice.CountByCategory(ctx)
	if err != nil {
		return err
	}
	if reports[id] > 0 || scenarios[id] > 0 {
		return platform.Fail(409, "IN_USE", "Kategori masih dipakai laporan atau skenario. Nonaktifkan saja kategori ini.")
	}
	if err := a.Categories.Delete(ctx, id); err != nil {
		return err
	}
	a.log(ctx, by, "CATEGORY_DELETED", "ScamCategory", id, map[string]any{"name": c.Name})
	return nil
}

// SaveScenario requires: kategori ada.
func (a *App) SaveScenario(ctx context.Context, by Actor, id string, in practice.Input) (practice.Scenario, error) {
	if _, err := a.Categories.Get(ctx, in.CategoryID); err != nil {
		return practice.Scenario{}, platform.Check{"categoryId": {"Kategori tidak valid"}}.Err()
	}
	s, err := a.Practice.Save(ctx, id, in)
	if err == nil {
		action := "CHALLENGE_UPDATED"
		if id == "" {
			action = "CHALLENGE_CREATED"
		}
		a.log(ctx, by, action, "ChallengeScenario", s.ID, map[string]any{"title": s.Title})
	}
	return s, err
}

func (a *App) DeleteScenario(ctx context.Context, by Actor, id string) error {
	s, _, err := a.Practice.Get(ctx, id)
	if err != nil {
		return err
	}
	if err := a.Practice.Delete(ctx, id); err != nil {
		return err
	}
	a.log(ctx, by, "CHALLENGE_DELETED", "ChallengeScenario", id, map[string]any{"title": s.Title})
	return nil
}

func (a *App) ReviewReport(ctx context.Context, by Actor, id, status string, note *string) (ReportDetail, error) {
	before, err := a.Reporting.Review(ctx, by.ID, id, status, note)
	if err != nil {
		return ReportDetail{}, err
	}
	a.log(ctx, by, "REPORT_STATUS_UPDATED", "ScamReport", id, map[string]any{"title": before.Title, "from": before.Status, "to": status})
	return a.ReportDetail(ctx, by.ID, id, true)
}

type AdminUser struct {
	accounts.User
	Count    map[string]int64 `json:"_count"`
	Progress map[string]int   `json:"progress"`
}

func (a *App) adminUsers(ctx context.Context, users []accounts.User) ([]AdminUser, error) {
	ids := []string{}
	for _, u := range users {
		ids = append(ids, u.ID)
	}
	scans, err := a.Scanning.CountByUsers(ctx, ids)
	if err != nil {
		return nil, err
	}
	reports, err := a.Reporting.CountByUsers(ctx, ids)
	if err != nil {
		return nil, err
	}
	attempts, err := a.Practice.AttemptsByUsers(ctx, ids)
	if err != nil {
		return nil, err
	}
	xp, err := a.Rewards.XPByUsers(ctx, ids)
	if err != nil {
		return nil, err
	}
	out := []AdminUser{}
	for _, u := range users {
		p := rewards.Level(xp[u.ID])
		out = append(out, AdminUser{u, map[string]int64{"scans": scans[u.ID], "reports": reports[u.ID], "attempts": attempts[u.ID]}, map[string]int{"xp": xp[u.ID], "level": p}})
	}
	return out, nil
}

func (a *App) Users(ctx context.Context, q, role, status string, p platform.Page) (platform.Paginated[AdminUser], error) {
	var empty platform.Paginated[AdminUser]
	users, total, err := a.Accounts.List(ctx, q, role, status, p)
	if err != nil {
		return empty, err
	}
	out, err := a.adminUsers(ctx, users)
	return platform.NewPaginated(out, total, p), err
}

func (a *App) User(ctx context.Context, id string) (AdminUser, error) {
	u, err := a.Accounts.Get(ctx, id)
	if err != nil {
		return AdminUser{}, err
	}
	out, err := a.adminUsers(ctx, []accounts.User{u})
	if err != nil {
		return AdminUser{}, err
	}
	badges, err := a.Rewards.Achievements(ctx, id)
	out[0].Count["achievements"] = int64(len(badges))
	return out[0], err
}

func (a *App) SetUserAccess(ctx context.Context, by Actor, id string, role, status *string) (accounts.User, error) {
	before, after, err := a.Accounts.SetAccess(ctx, by.ID, id, role, status)
	if err != nil {
		return after, err
	}
	if before.Role != after.Role {
		a.log(ctx, by, "USER_ROLE_CHANGED", "User", id, map[string]any{"email": before.Email, "from": before.Role, "to": after.Role})
	}
	if before.Status != after.Status {
		a.log(ctx, by, "USER_STATUS_CHANGED", "User", id, map[string]any{"email": before.Email, "from": before.Status, "to": after.Status})
	}
	return after, nil
}

type LogView struct {
	ID         string  `json:"id"`
	Action     string  `json:"action"`
	TargetType string  `json:"targetType"`
	TargetID   *string `json:"targetId"`
	Details    any     `json:"details"`
	IPAddress  *string `json:"ipAddress"`
	CreatedAt  any     `json:"createdAt"`
	Admin      UserRef `json:"admin"`
}

func (a *App) Logs(ctx context.Context, action, q string, p platform.Page) (map[string]any, error) {
	match, err := a.Accounts.SearchIDs(ctx, q)
	if err != nil {
		return nil, err
	}
	items, total, err := a.Audit.List(ctx, action, q, match, p)
	if err != nil {
		return nil, err
	}
	ids := []string{}
	for _, l := range items {
		ids = append(ids, l.AdminID)
	}
	users, err := a.Accounts.ByIDs(ctx, ids)
	if err != nil {
		return nil, err
	}
	out := []LogView{}
	for _, l := range items {
		u := users[l.AdminID]
		out = append(out, LogView{l.ID, l.Action, l.TargetType, l.TargetID, l.Details, l.IpAddress, l.CreatedAt, UserRef{u.ID, u.Name, u.Email}})
	}
	actions, err := a.Audit.Actions(ctx)
	page := platform.NewPaginated(out, total, p)
	return map[string]any{"items": page.Items, "page": page.Page, "pageSize": page.PageSize, "total": page.Total, "totalPages": page.TotalPages, "actions": slices.Clip(actions)}, err
}

func (a *App) AdminOverview(ctx context.Context) (map[string]any, error) {
	totals := map[string]int64{}
	var err error
	count := func(key string, f func() (int64, error)) {
		if err == nil {
			totals[key], err = f()
		}
	}
	count("users", func() (int64, error) { return a.Accounts.Total(ctx, "", "") })
	count("active", func() (int64, error) { return a.Accounts.Total(ctx, "", accounts.Active) })
	count("suspended", func() (int64, error) { return a.Accounts.Total(ctx, "", accounts.Suspended) })
	count("admins", func() (int64, error) { return a.Accounts.Total(ctx, accounts.RoleAdmin, "") })
	count("attempts", func() (int64, error) { return a.Practice.AttemptCount(ctx) })
	count("rules", func() (int64, error) { return a.Scanning.ActiveRuleCount(ctx) })
	count("scenarios", func() (int64, error) { return a.Practice.ActiveCount(ctx) })
	if err != nil {
		return nil, err
	}
	risk, err := a.Scanning.RiskCounts(ctx, "")
	if err != nil {
		return nil, err
	}
	totals["scans"] = risk["LOW"] + risk["MEDIUM"] + risk["HIGH"]
	byStatus, err := a.Reporting.CountByStatus(ctx)
	if err != nil {
		return nil, err
	}
	status := []map[string]any{}
	for _, s := range reporting.Statuses {
		totals["reports"] += byStatus[s]
		if byStatus[s] > 0 {
			status = append(status, map[string]any{"status": s, "count": byStatus[s]})
		}
	}
	since := a.since(14)
	scans, err := a.Scanning.TimesSince(ctx, "", since)
	if err != nil {
		return nil, err
	}
	users, err := a.Accounts.CreatedSince(ctx, since)
	if err != nil {
		return nil, err
	}
	reports, err := a.Reporting.CreatedSince(ctx, since)
	if err != nil {
		return nil, err
	}
	logs, err := a.Logs(ctx, "", "", platform.Page{Number: 1, Size: 8})
	if err != nil {
		return nil, err
	}
	activity := a.series(14, map[string][]time.Time{"scans": scans, "users": users, "reports": reports})
	return map[string]any{"totals": totals, "distribution": distribution(risk), "reportStatus": status, "activity": activity, "recentLogs": logs["items"]}, nil
}
