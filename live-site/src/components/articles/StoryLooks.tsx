import type { ReactNode } from "react";
import ArticleBody from "@/components/articles/ArticleBody";
import type { StoryLook } from "@/lib/articles";

/** Magazine look: the title and author sit on a large photo. */
export const MagazineHero = ({ photo, title, children }: { photo: string; title: string; children?: ReactNode }) => (
  <header className="relative mt-4 flex min-h-[26rem] items-end overflow-hidden rounded-lg md:min-h-[36rem]">
    <img src={photo} alt="" className="absolute inset-0 h-full w-full object-cover" />
    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
    <div className="relative w-full p-5 text-white md:p-10">
      <h1 className="font-display text-4xl font-bold leading-[1.05] md:text-6xl">{title}</h1>
      {children}
    </div>
  </header>
);

interface StoryTextProps {
  look: StoryLook;
  text: string;
  photo: string | null;
  place: string;
}

/** The text of a story in the look its author chose. The travel diary holds its own photo. */
export const StoryText = ({ look, text, photo, place }: StoryTextProps) => {
  const body = <ArticleBody text={text} look={look} />;
  if (look !== "diary") return body;
  return (
    <div className="story-paper px-5 py-8 md:px-12 md:py-12">
      {photo && (
        <figure className="mx-auto mb-8 max-w-md -rotate-2 bg-white p-3 pb-4 shadow-lg">
          <img src={photo} alt={place ? `Photo of ${place}` : ""} className="aspect-[4/3] w-full object-cover" />
          {place && <figcaption className="pt-3 text-center font-display text-base italic text-[#2b2620]">{place}</figcaption>}
        </figure>
      )}
      {body}
    </div>
  );
};
