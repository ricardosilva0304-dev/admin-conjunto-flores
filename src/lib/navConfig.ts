// Estructura de navegación agrupada.
// Cada "grupo" es lo que aparece en el sidebar.
// Cada grupo tiene uno o más "children" (pestañas internas), que son los
// mismos ids de activeTab que ya usa page.tsx para renderizar componentes.
// Si un grupo tiene un solo child con el mismo id que el grupo, no se
// muestra barra de pestañas internas (es una sección simple).

export interface NavChild {
  id: string;
  label: string;
}

export interface NavGroup {
  id: string;
  label: string;
  children: NavChild[];
}

export const navGroups: NavGroup[] = [
  {
    id: "resumen",
    label: "Resumen",
    children: [{ id: "resumen", label: "Resumen" }],
  },
  {
    id: "tesoreria",
    label: "Tesorería",
    children: [
      { id: "ingresos", label: "Ingresos" },
      { id: "egresos", label: "Egresos" },
      { id: "recibos", label: "Recibos" },
      { id: "balance", label: "Balance" },
    ],
  },
  {
    id: "cobros",
    label: "Cobros y Cartera",
    children: [
      { id: "causacion", label: "Causación" },
      { id: "deudores", label: "Deudores" },
      { id: "reportes", label: "Reportes" },
    ],
  },
  {
    id: "comunidad",
    label: "Comunidad",
    children: [
      { id: "residentes", label: "Residentes" },
      { id: "zonas", label: "Zonas Comunes" },
      { id: "documentos", label: "Documentos" },
    ],
  },
  {
    id: "portal",
    label: "Portal Residentes",
    children: [{ id: "portal", label: "Portal Residentes" }],
  },
  {
    id: "config",
    label: "Configuración",
    children: [{ id: "config", label: "Configuración" }],
  },
];

// Ids de leaf-tab permitidos para el rol "contador" (igual que el filtro original)
const CONTADOR_ALLOWED = ["resumen", "recibos", "balance", "deudores", "reportes"];

export function getVisibleGroups(role: string): NavGroup[] {
  if (role !== "contador") return navGroups;

  return navGroups
    .map((group) => ({
      ...group,
      children: group.children.filter((c) => CONTADOR_ALLOWED.includes(c.id)),
    }))
    .filter((group) => group.children.length > 0);
}

export function findGroupByTab(tabId: string): NavGroup | undefined {
  return navGroups.find((g) => g.children.some((c) => c.id === tabId));
}
