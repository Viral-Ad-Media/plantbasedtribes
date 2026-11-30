import { Heading } from "../../_components/ui";
import { ProductDesigner } from "../designer";

export const metadata = { title: "Add New Product" };

export default function NewProduct() {
  return (
    <div>
      <Heading title="Add New Product" />
      <ProductDesigner id={null} />
    </div>
  );
}
