# VolunTree Willow

## Run the compiled site

Use the existing VolunTree root with Node 22 or later for development. Serve html, css, js, assets and habitat together over localhost or HTTPS. The public entry is /html/index.html. Habitat starts at /habitat/login.html. Keep backups, database files, the installer, and build sources outside public hosting.

## Edit and rebuild

In web, run npm ci and then npm run build. Next.js generates all public and Habitat routes from pages/[slug].jsx. The export step writes the production files back into the parent project. Use a local static server at that parent after building. Next dev is not the integrated site.

- templates contains each page shell and the DOM hooks required by the existing services. Edit these instead of the exported HTML.
- components/Site.jsx defines shared navigation, homepage photography, shortcuts, and community needs. Keep language attributes on translatable copy.
- field.css selects Tailwind utilities. design.css and landscape.css supply the underlying V4 styles. canopy.css and admin.css implement the new visual design.
- components/Motion.js uses GSAP ScrollTrigger, Lenis and the Framer Motion DOM API. The export bundles it to js/voluntree-motion.js. Interaction remains in the existing ES modules so login callbacks and Supabase channels have one owner.
- export.mjs also refreshes the Habitat integrity manifest. Only build from trusted local files. Do not edit generated files before publishing.

## Database compatibility

The project keeps the existing js/supabase.js. Only a public browser key belongs there. Never use a service role key. This build expects the V2 profile, team, needs and moderation RPCs and the existing forms and Habitat schema. Check Google redirect URLs for your host. No SQL executes during build or install. If the backend predates V2, compare database/voluntree-v2.sql with the deployed schema before enabling this release. Do not run historical scripts as a sequence or treat schema.sql as a new database installer.

Test a signed-in account in Passport. Submit a community request, an opportunity, and private feedback. Confirm the request and feedback in Habitat's Community inbox and the opportunity in Volunteer opportunities. Verify a team message from a second authorized team account. Review access and moderation before publishing. Simulated test runs do not verify the live database.

## Windows updater

Stop live sync and drag the extracted project folder onto VolunTree_Willow_11.cmd. This targets the December 27 upload VolunTree (2).zip. Existing mission review, readiness, safety, and Habitat Explorer modules are retained. Community needs remain hidden as supplied. Unknown differences in target files stop the update before writes. Keep the sibling Willow11-backup folder in place. Drop it onto the same updater to restore changed files. This restores local files only.

## Willow changes

Discovery.jsx holds the bilingual section following About Us and the interest quiz invitation. Site.jsx includes the bird logo, photo gallery and contribution link. Motion.js binds keyboard, pointer and scroll interactions and observes reduced motion preferences. GSAP, ScrollTrigger and Lenis are bundled as local vendor files. Framer Motion provides the Motion DOM functions. The lockfile covers the build dependencies.

This release preserves the Canopy palette and leaf dimensions, with a heavier label and transparent bird logo. Photography, original artwork and user uploads retain their own colors. Local photographs for demo content and empty covers are under assets/images/stories. Organizer covers take precedence. Legacy unused stock image folders are omitted from the archive, and local originals are kept during updates.
