# SkillBridge — Final Submission Deliverables

Everything here was produced from the real SkillBridge application in this repository: the React frontend (`client/`), the Node.js/Express API (`src/`) and a PostgreSQL database migrated with Prisma and filled by the repository's own seed scripts (`npm run seed`, then `npm run seed:account -- --email leader@skillbridge.com`). Nothing was drawn or edited by hand.

| File | What it is |
| --- | --- |
| `screenshots/` | 30 PNG screenshots of the running website (1440 px wide desktop viewport, 2× pixel density, default Dark Professional theme) |
| `SkillBridge_Website_Screenshots.pdf` | Screenshot appendix, 30 A4 pages, organised by report sections 9.1 to 9.7 with captions and page numbers |
| `SkillBridge_Demo.mp4` | Demo video of real browser sessions, 5:51, 1920×1200, H.264, English captions, no music |
| `SkillBridge_Demo_Script.txt` | Section-by-section script for the video, with timestamps, what the viewer sees, the explanation and every caption |
| `SkillBridge_Team_Guide_AR.pdf` | Arabic (Egyptian, RTL) team study guide, 59 A4 pages: overview, tech stack, one chapter per member, Q&A, collaboration, demo prep, revision sheets |
| `SkillBridge_Team_Guide_EN.pdf` | English edition of the same team guide, 58 A4 pages, with the same sections, diagrams and code excerpts |

## Screenshots

Open any PNG directly. File names follow the report sections:

| Report section | Files |
| --- | --- |
| 9.1 Public Landing Page | `01-landing-page.png` (full page), `01b-landing-hero.png`, `01c-landing-how-it-works.png`, `01d-landing-features.png` |
| 9.2 Login and Registration | `02-login.png`, `03-registration.png` (Member selected), `03b-registration-project-leader.png` |
| 9.3 Member Dashboard | `04-member-dashboard.png`, `04b-leader-dashboard.png`, `04c-my-tasks.png` |
| 9.4 Explore Projects and Project Details | `05-explore-projects.png`, `05b-explore-projects-filtered.png`, `06-project-details.png`, `06b-project-details-leader.png` |
| 9.5 Project Workspace: Tasks, Team and Chat | `07-project-workspace.png` (Kanban board), `07b-task-list-view.png`, `07c-task-details.png`, `07d-team-members.png`, `07e-team-join-requests-invitations.png`, `07f-invitations.png`, `07g-project-chat.png` |
| 9.6 Notifications, Files and Analytics | `08-notifications.png`, `09-files.png`, `09b-files-upload-unavailable.png`, `10-analytics.png`, `10b-leader-dashboard-analytics.png` |
| 9.7 Admin Dashboard and Management | `11-admin-dashboard.png`, `11b-admin-users.png`, `11c-admin-projects.png`, `11d-admin-skills.png` |

Accounts used: the seeded demo accounts Member Demo, Leader Demo and Admin User. Long pages are captured in full; the others at the 1440×900 viewport.

## Using the screenshots PDF in the university report

`SkillBridge_Website_Screenshots.pdf` is a separate appendix. It does not change your Project Report. For each report section, find the matching section in the PDF, read the caption, and insert the PNG with the same file name (shown under each figure) into your report. The PNGs are full resolution (2880 px wide), so they stay sharp when scaled down. The figure numbers in the PDF (for example Figure 9.5.1) can be reused as captions in the report.

## Playing the demo video

`SkillBridge_Demo.mp4` is a standard H.264 MP4 that plays in VLC, Windows Media Player / Films & TV, QuickTime, any browser, or PowerPoint. The audio track is silent on purpose. To narrate during the presentation, read the "Explanation" paragraphs from `SkillBridge_Demo_Script.txt`; the timestamps match the video.

Sections: Introduction (0:00), Landing page (0:12), Authentication (0:53), Member dashboard (1:23), Explore projects (1:46), Project workspace (2:27), Notifications, files and analytics (4:08), Admin (5:01), Conclusion (5:39).

## Using the team guide (Arabic and English)

Each member should read their own chapter in Section C, then the shared Sections D, E and F, and finally use their revision sheet in Section G the day before the discussion. Nagham's Database Design chapter includes the ER diagram generated from `prisma/schema.prisma`. Statements that could not be confirmed from the code (for example who wrote which file) are marked "يحتاج مراجعة من الفريق" in the Arabic edition and "Needs team review" in the English edition, for the team to check.

## Limitations and incomplete features

- **File uploads:** they need Cloudinary credentials (`CLOUDINARY_*`), which the local environment used here did not have. The API answers HTTP 503 and the app shows "Uploads are unavailable". The screenshots and the video show this real state; no uploaded file is shown. With Cloudinary configured, uploads go through the same Files tab.
- **No password reset:** the backend has no forgot/reset password endpoint, so it is not shown.
- **Skill catalogue:** admins can add skills but not rename or delete them (API limitation).
- **Task board:** loads up to 100 tasks per project (API page limit).
- `client/README.md` still lists "No apply to join" under limitations, but join requests are implemented in the current code (they appear in the screenshots and the video).
- The demo video records changes made on camera to the local demo database (a new "Demo Student" account, a task, a comment, a chat message and an accepted join request). They do not affect any deployed database.

## Security

No passwords, API keys, JWT secrets, database URLs or `.env` values appear in any screenshot, the video, the script or the guide. Password fields are shown empty or masked. The demo-account emails visible in admin screens are the seeded demo accounts documented in the repository README.
