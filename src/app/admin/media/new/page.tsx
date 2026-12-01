import { Heading } from "../../_components/ui";
import { Uploader } from "./uploader";

export const metadata = { title: "Upload New Media" };

export default function NewMedia() {
  return (
    <div>
      <Heading title="Upload New Media" />
      <Uploader />
      <p className="description mt-3">
        JPG, PNG, WebP, GIF, AVIF, SVG and PDF. Photos of any size are resized in your browser to at most 2560px and about 3.5 MB before they
        upload, so large camera files work too.
      </p>
    </div>
  );
}
