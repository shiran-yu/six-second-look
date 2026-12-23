import { useConvex, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Cover } from "../look/Cover.tsx";
import { chooseDemo } from "../look/demos.ts";
import { LookFlow } from "../look/LookFlow.tsx";
import { historyMemory } from "../look/memory.ts";
import { StuckExample } from "../look/StuckExample.tsx";
import { Button, Link } from "../ui/index.ts";

export default function Landing() {
  const convex = useConvex();
  const loadedDemos = useQuery(api.resumes.demos, {});

  return (
    <LookFlow
      kind="demo"
      tagline="Find out what people remember of your resume"
      chooseSlug={async () => chooseDemo(loadedDemos ?? (await convex.query(api.resumes.demos, {})))}
      memory={historyMemory}
      offersAnother
      opening={(start, problem, canSpeak) => (
        <Cover
          note="A made-up resume appears here, and you can scroll it. After six seconds it is gone, and we ask what you saw."
          problem={problem}
          onStart={start}
          canSpeak={canSpeak}
          beside={<StuckExample />}
        >
          <div className="look-aside cluster">
            <Button variant="quiet" to="/new">
              Test your own resume
            </Button>
            <Link to="/room">Look together in a room</Link>
          </div>
        </Cover>
      )}
    />
  );
}
