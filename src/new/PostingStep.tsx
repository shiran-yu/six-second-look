import { useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { problemSentence } from "../results/problem.ts";
import { guestKey } from "../session.ts";
import { Button, SlowNote, TextArea, TextField } from "../ui/index.ts";

export interface PostingStepProps {
  /** What stands in the two fields at first. */
  initialLink: string;
  initialText: string;
  onPosting: (postingId: Id<"postings">) => void;
}

/** The address with a scheme, or null when it is not a web address. */
function webAddress(written: string): string | null {
  const address = /^https?:\/\//i.test(written) ? written : `https://${written}`;
  if (/\s/.test(written)) return null;
  // URL.canParse would be shorter, but Safari has it only from 17.
  try {
    return new URL(address).hostname.includes(".") ? address : null;
  } catch {
    return null;
  }
}

export function PostingStep({ initialLink, initialText, onPosting }: PostingStepProps) {
  const requestPosting = useMutation(api.postings.request);
  const pastePosting = useMutation(api.postings.paste);
  const readsLinks = useQuery(api.postings.enabled, {}) === true;
  const [link, setLink] = useState(initialLink);
  const [text, setText] = useState(initialText);
  const [sending, setSending] = useState<"link" | "text" | null>(null);
  const [linkProblem, setLinkProblem] = useState<string | null>(null);
  const [textProblem, setTextProblem] = useState<string | null>(null);

  const sendLink = async (event: FormEvent) => {
    event.preventDefault();
    if (sending !== null) return;
    const url = webAddress(link.trim());
    if (url === null) {
      setLinkProblem("Paste the full address of the posting, such as https://example.com/jobs/12.");
      return;
    }
    setSending("link");
    setLinkProblem(null);
    try {
      const { postingId } = await requestPosting({ guestKey: guestKey(), url });
      onPosting(postingId);
    } catch (error) {
      setLinkProblem(
        problemSentence(error, "The link could not be sent. Try again, or paste the text instead."),
      );
    } finally {
      setSending(null);
    }
  };

  const sendText = async (event: FormEvent) => {
    event.preventDefault();
    if (sending !== null) return;
    if (text.trim() === "") {
      setTextProblem("Paste the text of the posting first.");
      return;
    }
    setSending("text");
    setTextProblem(null);
    try {
      const { postingId } = await pastePosting({ guestKey: guestKey(), text });
      onPosting(postingId);
    } catch (error) {
      setTextProblem(problemSentence(error, "The text could not be sent. Try again in a minute."));
    } finally {
      setSending(null);
    }
  };

  return (
    <div className="posting-ways">
      {readsLinks && (
        <form className="stack" noValidate onSubmit={(event) => void sendLink(event)}>
          <TextField
            label="Paste the link to the posting"
            type="url"
            value={link}
            onChange={setLink}
            autoComplete="off"
            hint="Firecrawl reads the page. Some sites, LinkedIn among them, do not allow it."
            error={linkProblem}
          />
          <Button type="submit" busy={sending === "link"}>
            Read the link
          </Button>
          {sending === "link" && <SlowNote />}
        </form>
      )}
      <form className="stack" noValidate onSubmit={(event) => void sendText(event)}>
        <TextArea
          label="Paste the text of the posting"
          value={text}
          onChange={setText}
          rows={6}
          hint="Works for every site. Include the job title and the requirements."
          error={textProblem}
        />
        <Button type="submit" busy={sending === "text"}>
          Use this text
        </Button>
        {sending === "text" && <SlowNote />}
      </form>
    </div>
  );
}
