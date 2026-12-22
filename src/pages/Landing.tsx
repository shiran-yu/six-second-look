import { useConvex, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Cover } from "../look/Cover.tsx";
import { chooseDemo } from "../look/demos.ts";
import { LookFlow } from "../look/LookFlow.tsx";
import { historyMemory } from "../look/memory.ts";
import { Link } from "../ui/index.ts";

export default function Landing() {
  const convex = useConvex();
  const loadedDemos = useQuery(api.resumes.demos, {});

  return (
    <LookFlow
      kind="demo"
      chooseSlug={async () => chooseDemo(loadedDemos ?? (await convex.query(api.resumes.demos, {})))}
      memory={historyMemory}
      offersAnother
      opening={(start, problem) => (
        <Cover
          eyebrow="See what people remember of a resume"
          note="A made-up resume appears here, and you can scroll it. Then it is gone and we ask what you saw."
          problem={problem}
          onStart={start}
        >
          <p className="look-aside">
            <Link to="/new">Then test your own: send a link and see what people remember.</Link>
          </p>
        </Cover>
      )}
    />
  );
}
