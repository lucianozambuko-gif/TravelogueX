import { SLIDE_COLORS, slideFileUrl, type Slide } from "@/lib/storySlides";
import { cn } from "@/lib/utils";

/** One slide. Sizes follow the width of the box it sits in, so a small preview looks like the real thing. */
const SlideView = ({ slide, alt = "" }: { slide: Slide; alt?: string }) => {
  const color = SLIDE_COLORS.find((c) => c.value === slide.color) ?? SLIDE_COLORS[0];
  const photo = slideFileUrl(slide.photo);
  const text = slide.text.trim();
  const long = text.length > 90;
  const words = (big: boolean) => (
    <p
      className={cn(
        "whitespace-pre-line break-words font-display font-semibold leading-snug",
        big ? (long ? "text-[min(4.2cqw,2.25rem)]" : "text-[min(5.8cqw,3.25rem)]") : long ? "text-[min(3.3cqw,1.6rem)]" : "text-[min(4.4cqw,1.9rem)]",
      )}
    >
      {text}
    </p>
  );
  const img = (fit: string) => <img src={photo!} alt={alt} draggable={false} className={cn("h-full w-full", fit)} />;
  const body = () => {
    if (!photo) return <div className="flex h-full items-center justify-center p-[8%] text-center">{words(true)}</div>;
    if (slide.look === "whole") {
      return (
        <div className="flex h-full flex-col">
          <div className="min-h-0 flex-1">{img("object-contain")}</div>
          {text && <div className="px-[4%] py-[2%] text-center">{words(false)}</div>}
        </div>
      );
    }
    if (slide.look === "side" && text) {
      return (
        <div className="grid h-full grid-cols-2">
          <div className="min-h-0">{img("object-cover")}</div>
          <div className="flex min-h-0 items-center overflow-hidden p-[10%]">{words(false)}</div>
        </div>
      );
    }
    return (
      <>
        {img("object-cover")}
        {text && (slide.look === "center" ? (
          <div className="absolute inset-0 flex items-center justify-center bg-black/45 p-[8%] text-center text-white">{words(true)}</div>
        ) : (
          <div className="absolute inset-x-0 bottom-0 px-[5%] py-[3%]" style={{ background: color.background, color: color.text }}>{words(false)}</div>
        ))}
      </>
    );
  };
  return (
    <div className="absolute inset-0 overflow-hidden [container-type:inline-size]" style={{ background: color.background, color: color.text }}>{body()}</div>
  );
};

export default SlideView;
