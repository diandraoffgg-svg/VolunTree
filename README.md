# VolunTree
VolunTree 🌱

ENG 🇬🇧
VolunTree is a bilingual web platform that empowers young people to discover accessible local and global volunteering opportunities, share experiences, and connect with a community of changemakers. Built with HTML, CSS, JavaScript, and Supabase.

# Profile setup

Merge the html, css and js directories into your existing VolunTree project. Keep your assets directory and your configured js/supabase.js, which exports the signed-in browser client as supabase.

Run database/community-profiles.sql once in your Supabase SQL editor before serving the updated pages. The migration expects your existing public.experience_posts table and its author_id UUID column. It adds a public profile table and a computed relationship for community posts. Keep your existing Google OAuth provider and allow the profile page URL as an OAuth redirect for each deployed site.

Open html/profile.html through your web server. Sign in, enter your display name and bio, choose a photo and save. Names start from Google account metadata. Email comes from the signed-in account and is never written into the public profile table. The browser crops uploads to a small square JPEG and saves the thumbnail with the profile, so no additional storage bucket is required.

Profiles are editable only by their owners. Display name, bio and avatar are public. Community list, story reader and homepage experience cards request the author's current name and avatar. Reload an open community page after saving to see changes. Members without a saved profile have a fallback byline.

## Competition build

See [Team A release guide](docs/technical/TEAM-A.md) for supported routes, deployment checks, Supabase dependencies and recovery. The profile instructions above describe one subsystem. They do not provision a new VolunTree database.
