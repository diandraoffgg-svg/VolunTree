# VolunTree frontend

The installed html and css folders contain the production export. Serve the project root over HTTPS or localhost. Deploy html, css, assets, js and habitat together. Never deploy database, backups, development dependencies or the CMD updater as public files.

To rebuild the React navigation, homepage banner and Community needs UI, install Node 22 or newer and run npm ci then npm run build in this web folder. Next.js produces static pages, then export.mjs inserts the components and Tailwind utilities into the existing website. Preserve the HTML marker comments. Edit design.css for the base design and landscape.css for the V4 layouts. Shared actions use the project's existing browser modules. The generated out directory is an intermediate build.

Use the existing Supabase project and Google redirect URL. The V4 design needs no database changes on V2. Only if the V2 features have never been installed, review and run database/voluntree-v2.sql once in the project SQL Editor. The script checks required project functions and opportunity fields. It installs or updates the profile, opportunity, feedback, team and community RPCs in one transaction. It retains the user tables and existing profiles, opportunity records, and team messages. After installation do not re-run earlier Connect or forms migrations over V2.

Review needs, feedback and chat reports in Habitat's Review page under Community inbox. Pending volunteer listings stay in Volunteer opportunities. Only approved needs appear on Community. Messages remain private to current teammates, with the last 40 returned from a rolling history of 100. Reported content is copied to the private review queue. Contact filtering is a basic precaution. Staff should review reports and set a retention policy for reports and private feedback.

Rollback by dropping the sibling VT4-backup folder onto this same CMD. It restores local files only. An existing project database backup is needed for a database rollback. Keep the folder name and backup location unchanged.
