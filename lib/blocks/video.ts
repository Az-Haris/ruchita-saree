/** Turns a pasted YouTube or Facebook link into an embed URL, or null if it is neither. */
export function videoEmbed(input: string): { src: string; thumbnail: string | null } | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.replace(/^(www|m)\./, "");
  if (host === "youtube.com" || host === "youtu.be") {
    const id = host === "youtu.be" ? url.pathname.slice(1) : (url.searchParams.get("v") ?? url.pathname.match(/^\/(?:shorts|embed)\/([^/]+)/)?.[1]);
    if (!id || !/^[\w-]{11}$/.test(id)) return null;
    return { src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1`, thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` };
  }
  if (host === "facebook.com" || host === "fb.watch") {
    return { src: `https://www.facebook.com/plugins/video.php?show_text=false&autoplay=true&href=${encodeURIComponent(url.href)}`, thumbnail: null };
  }
  return null;
}
