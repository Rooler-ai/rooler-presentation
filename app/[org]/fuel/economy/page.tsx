import { FuelEconomyTable } from "@/features/fuel-economy";

export default function FuelEconomyPage() {
  return (
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      <header className="flex h-[55px] shrink-0 items-center border-b border-line bg-surface px-4">
        <h1 className="text-xl leading-8 font-medium text-label">Fuel Economy</h1>
      </header>

      <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
        <FuelEconomyTable />
      </div>
    </div>
  );
}
