import { ZIMBABWE_LOCATIONS } from "@/lib/zimbabwe-locations";
export default function CityOptions({ id }: { id: string }) {
  return (
    <datalist id={id}>
      {ZIMBABWE_LOCATIONS.map((city) => (
        <option key={city.name} value={city.name}>
          {city.province}
        </option>
      ))}
    </datalist>
  );
}
