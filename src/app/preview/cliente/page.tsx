import { PreviewBanner } from "@/components/preview/preview-banner";
import { MenuClient } from "@/app/m/[tenant]/[table]/menu-client";
import { mockMenuPayloadSistema } from "@/lib/demo/mock";

export default function PreviewCliente() {
  return (
    <div>
      <PreviewBanner active="/preview/cliente" />
      {/* Plan con pedidos: opciones y extras, 10 % de servicio y llamados de mesa (1.16.0). */}
      <MenuClient data={mockMenuPayloadSistema} slug="demo" token="demo-token" demo />
    </div>
  );
}
