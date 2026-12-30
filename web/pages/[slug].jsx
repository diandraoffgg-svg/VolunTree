import { WhyVolunteer, InterestQuiz } from "../components/Discovery";
import { Boughs } from "../components/Branch";
import fs from "node:fs";
import { Navigation, Banner, Needs, Pathways } from "../components/Site";

// Generate one route per trusted local template. Member data never enters the build.
export function getStaticPaths() {
    const paths = fs.readdirSync("templates").filter(name => name.endsWith(".html"))
        .map(name => ({ params: { slug: name.slice(0, -5) } }));
    return { paths, fallback: false };
}
export function getStaticProps({ params: { slug } }) {
    const source = fs.readFileSync("templates/" + slug + ".html", "utf8");
    const body = source.split(/<body[^>]*>/i)[1].split("</body>")[0];
    return { props: { parts: body.split(/<!--(NAV|BANNER|NEEDS|PATHS|WHY|QUIZ|BOUGHS)-->/g) } };
}
const slots = { BOUGHS: Boughs, NAV: Navigation, BANNER: Banner, NEEDS: Needs, PATHS: Pathways, WHY: WhyVolunteer, QUIZ: InterestQuiz };
export default function Page({ parts }) {
    return <div id="vt-export">{parts.map((part, i) => {
        const Component = i % 2 === 1 ? slots[part] : null;
        return Component ? <Component key={i} /> :
            <div key={i} data-fragment="" dangerouslySetInnerHTML={{ __html: part + "<!--end-fragment-->" }} />;
    })}<span data-end="" /></div>;
}
