import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Cover } from "../look/Cover.tsx";
import { LookFlow } from "../look/LookFlow.tsx";
import { forgetTicket, linkMemory } from "../look/memory.ts";
import { Button, Page, Skeleton, SlowNote, useRouteParam } from "../ui/index.ts";

export default function Look() {
  const slug = useRouteParam("slug") ?? "";
  const [memory] = useState(() => {
    if (window.location.search === "?again") {
      forgetTicket(slug);
      // Gone from the address, so that a reload goes on with the new look.
      window.history.replaceState(null, "", window.location.pathname);
    }
    return linkMemory(slug);
  });
  const page = useQuery(api.resumes.forReview, { slug });

  if (page === undefined) {
    return (
      <Page title="A six second look">
        <Skeleton />
        <SlowNote>This is taking longer than usual. Check your connection.</SlowNote>
      </Page>
    );
  }

  if (page === null) {
    return (
      <Page title="Link closed">
        <div className="stack">
          <h1 className="title">This link does not work any more.</h1>
          <p>
            Pages are deleted after 30 days, or sooner when their owner removes them. If you typed
            the link, check it for a missing letter.
          </p>
          <Button to="/">Try a made-up resume</Button>
        </div>
      </Page>
    );
  }

  const isDemo = page.kind === "demo";
  return (
    <LookFlow
      title="A six second look"
      kind={page.kind}
      chooseSlug={async () => slug}
      memory={memory}
      opening={(start, problem, canSpeak) => (
        <Cover
          eyebrow={isDemo ? "A made-up resume" : "Someone asked for your first look"}
          note="You can scroll. Then the page is gone and five short questions follow. No name, no account."
          problem={problem}
          onStart={start}
          canSpeak={canSpeak}
          ownerReads={!isDemo}
        />
      )}
    />
  );
}
