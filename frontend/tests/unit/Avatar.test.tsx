import { fireEvent, render } from "@testing-library/react";
import { expect, it } from "vitest";
import Avatar from "../../src/components/Avatar.js";
import { me } from "../fixtures.js";

it("shows the Google photo, and the initials when it cannot be loaded", () => {
  const pictureUrl = "https://lh3.googleusercontent.com/alice";
  const { container } = render(<Avatar person={{ ...me, pictureUrl }} />);
  const photo = container.querySelector("img")!;
  expect(photo.src).toBe(pictureUrl);
  expect(container.textContent).toBe("");

  fireEvent.error(photo);
  expect(container.querySelector("img")).toBeNull();
  expect(container.textContent).toBe("AD");
});
