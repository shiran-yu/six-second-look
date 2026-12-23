import { useState } from "react";
import type { ReactNode } from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { problemSentence } from "../results/problem.ts";
import { navigate } from "../router.tsx";
import { guestKey } from "../session.ts";
import { Button } from "../ui/index.ts";
import type { ButtonProps } from "../ui/index.ts";

export interface OpenRoomProps {
  page: { slug: string } | { ownerKey: string };
  variant?: ButtonProps["variant"];
  children: ReactNode;
}

/** Opens a room for a page and goes to its big screen. */
export function OpenRoom({ page, variant = "quiet", children }: OpenRoomProps) {
  const [isOpening, setIsOpening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const open = useMutation(api.rooms.open);

  const press = async () => {
    setIsOpening(true);
    setProblem(null);
    try {
      const { hostKey } = await open({ page, guestKey: guestKey() });
      navigate(`/room#${hostKey}`);
    } catch (error) {
      setProblem(problemSentence(error, "The room did not open. Try again."));
      setIsOpening(false);
    }
  };

  return (
    <div className="stack stack--tight">
      <Button variant={variant} busy={isOpening} onClick={() => void press()}>
        {children}
      </Button>
      {problem !== null && <p role="alert">{problem}</p>}
    </div>
  );
}
