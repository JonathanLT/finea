import { useState } from "react";
import { initials } from "../lib/people.js";

interface Props {
  person: {
    email: string;
    firstName: string | null;
    lastName: string | null;
    pictureUrl: string | null;
  };
  className?: string;
}

/** The Google photo, or the initials when there is none or it cannot be loaded. */
export default function Avatar({ person, className = "bg-primary" }: Props) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const { pictureUrl } = person;

  if (pictureUrl && pictureUrl !== failedUrl) {
    return (
      <img
        src={pictureUrl}
        alt=""
        // Google sometimes refuses its photos to a page that says where it is.
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(pictureUrl)}
        className="h-10 w-10 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white ${className}`}
    >
      {initials(person)}
    </span>
  );
}
