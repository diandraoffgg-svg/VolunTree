# Install the profile and community repair

1. In the Supabase project used by VolunTree, run `database/profile-community-update.sql` in the SQL Editor. This migration uses the existing profiles.id, display_name and avatar_url columns and the existing experience_posts.author_id column. If you installed the earlier community_profiles package, its saved edits are copied once. Existing profile roles, moderation, and account creation stay in place.
2. Merge the included html, css and js directories into your project. Keep your configured js/supabase.js and assets. Use the included versions of both js/experience.js and js/data.js. They are used by multiple pages. No additional Storage bucket is required.
3. Open html/profile.html via your existing web server. In Supabase Auth, allow that URL as a Google OAuth redirect for local development and your deployed site.

## Verify in your project

- Signed out, browse approved community stories and open a story. Author details are optional. A missing byline service should leave both feed and reader usable.
- Sign in with Google. The right-hand navbar shortcut opens your profile. Google provides the read-only email. It is never sent in a profile save or an author lookup.
- Choose Upload photo, select a JPG, PNG or WebP up to 5 MB and inspect the preview. Save changes. Reopen the page and a story you authored to check the saved portrait in both places.
- Log out from the profile page. The navbar should return to its signed-out state. Visit the community again as a guest to check the published byline.
