# VolunTree and Habitat | Team A release guide

This build targets the existing Supabase project. The installer never changes policies, credentials, XP, or production data. It does not provision an empty Supabase instance.

## Local launch

Use Windows PowerShell 5.1 or PowerShell 7 on Windows. Stop any previous Live Server before starting. Run VolunTree_TeamA40.ps1 from Downloads. The default project is Documents/VolunTree. Use -ProjectPath to select another clone. Use -CheckOnly for preflight or -NoLaunch for local installation alone. Use -CheckOnly -AuditDb for optional read-only checks. Only a project operator should enter the personal token in the hidden local prompt. No privileged key belongs in a browser or public repository.

The local launcher binds only to 127.0.0.1 port 5500. It checks the served JavaScript against local source. Keep its window open. Press Enter to stop the server it started. A conflicting listener is never killed automatically. If a browser still shows outdated navigation, open the exact address printed by the launcher and hard-refresh.

## Verification for two accounts

Use separate browser profiles for the participant and an independent Habitat administrator. Use synthetic, non-identifying examples. Real submissions write records. Do not send identity documents, faces, school identifiers, phone numbers or addresses.

| Page | Action | Expected result |
|---|---|---|
| html/profile.html | Sign in, reload, sign out | Correct session. Private content clears after logout. |
| html/contact.html | Send one test message | Habitat #inbox shows it under Contact & reports. Mark it handled and refresh. |
| html/teams.html | Two members in the same team send a phrase and reply | Other account sees the exchange. Personal notes stay local. |
| html/teams.html | Check membership | Ineligible accounts cannot send free text. Verified text is limited to the matching group. Never approve your own request. |
| habitat/index.html#inbox | Check Contact, team reports, membership and progress | Each tab loads independently. Handling reports is an admin action. |
| html/missions.html | Start an eligible mission, reload | Read back the same saved progress. Practice mode must not imply XP. |
| html/mission-detail.html | Submit a review mission then upload evidence | Pending request precedes upload. Confirm registered file count. No XP before approval. |
| habitat/index.html#explorer/missions | Expand a pending request and load private image | Inspect the correct image, verify privacy and relevance. Closing it clears confirmations. |
| Habitat mission decision | Review evidence first, give a reason and decide | Server checks eligibility. Refresh the participant Passport and queue. Repeating a decision must not award XP twice. |
| html/mission-detail.html?slug=lead-together | Check membership, eligibility and proposal availability | Four members are required. Proposals remain closed when the server pauses them. Team badge follows verified participation. |

## Data paths

| Component | Supabase interfaces |
|---|---|
| Habitat auth | is_admin and the signed-in user session |
| Contact and reports | send_voluntree_message, vt_inbox29, vt_connect.flags |
| Community access | vt_request34, vt_my_access_request, vt_admin_access_requests, vt_verify_request34 |
| Team room | vt_room33, vt_room_signal33, vt_room29 fallback |
| Team activities | vt_team_activity_center, vt_my_lead_together, vt_team_activity_review_center |
| Mission progress | start_mission, mission_submissions, vt_progress29 |
| Review | vt_submit_mission_review, vt_my_mission_review, vt_admin_mission_reviews, vt_decide_mission_review |
| Private evidence | vt_reserve_mission_evidence, vt-evidence-upload, vt_mission_evidence_list, vt_admin_review_mission_evidence |

An upload reservation is not a file. A file in Storage must also have a matching registered evidence record. Check the previous upload before attempting another. The private bucket must stay private. Review flags and server authorization remain authoritative.

## Release checklist

- Compare the Team A and Team B base commits. Review git status and git diff. Do not stage local backups, private audit exports, tokens, test credentials, or unrelated files. Merge via a reviewed branch.
- Publish only necessary web assets. Exclude testing pages, docs, SQL, backups, debug files and secrets. Keep module paths and relative assets intact. Use HTTPS for the public domain.
- Check Supabase Auth redirect URLs against the actual deployment URL. Verify the actual origin in VT_EVIDENCE_ALLOWED_ORIGINS. Confirm upload and preview flags, private bucket, RLS and role isolation. Do not use a wildcard for private evidence.
- Repeat the table above on the deployed domain, including mobile, both languages, and a second account. A successful local preview does not prove production readiness.
- Keep one fallback demo recording. If a step is unverified, describe it as such.

## Recovery

The installer prints a sibling backup directory with manifest.json. Stop the preview, then run the same installer with -RestoreFrom and that exact directory. It refuses to overwrite subsequent edits. Restore affects only the files written by this release. It never reverts server data, commits or unrelated work.
