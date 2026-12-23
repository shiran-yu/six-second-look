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
      opening={(start, problem, canSpeak) => (
        <Cover
          purpose="Find out what people remember of your resume. Start with a made-up one."
          note="The resume appears here, and you can scroll it. Then it is gone and we ask what you saw."
          problem={problem}
          onStart={start}
          canSpeak={canSpeak}
        >
          <p className="look-aside">
            <Link to="/new">Test your own resume on real people</Link>
          </p>
          <p className="look-aside muted">
            <Link to="/both">See both sides at once</Link>, or{" "}
            <Link to="/room">look together in a room</Link>
          </p>
        </Cover>
      )}
    />
  );
}
