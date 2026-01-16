import { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MapContainer, TileLayer, Marker, useMap } from "react-leaflet";
import { MapPin, Loader2 } from "lucide-react";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// Fix for default marker icon
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

interface AddressData {
  adresse: string;
  code_postal: string;
  ville: string;
}

interface AddressInputProps {
  value: AddressData;
  onChange: (data: AddressData) => void;
}

interface AddressSuggestion {
  label: string;
  context: string;
  name: string;
  postcode: string;
  city: string;
  coordinates: [number, number];
}

// Component to update map view when coordinates change
function MapUpdater({ center }: { center: [number, number] | null }) {
  const map = useMap();
  
  useEffect(() => {
    if (center) {
      map.setView(center, 15);
    }
  }, [center, map]);
  
  return null;
}

export function AddressInput({ value, onChange }: AddressInputProps) {
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [coordinates, setCoordinates] = useState<[number, number] | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const debounceRef = useRef<NodeJS.Timeout>();
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Close suggestions when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Search for addresses using the French government API
  const searchAddress = async (query: string) => {
    if (query.length < 3) {
      setSuggestions([]);
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(
        `https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(query)}&limit=5`
      );
      const data = await response.json();
      
      const results: AddressSuggestion[] = data.features.map((feature: any) => ({
        label: feature.properties.label,
        context: feature.properties.context,
        name: feature.properties.name,
        postcode: feature.properties.postcode,
        city: feature.properties.city,
        coordinates: [feature.geometry.coordinates[1], feature.geometry.coordinates[0]] as [number, number],
      }));
      
      setSuggestions(results);
      setShowSuggestions(true);
    } catch (error) {
      console.error("Erreur lors de la recherche d'adresse:", error);
      setSuggestions([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddressSearch = (query: string) => {
    setSearchQuery(query);
    
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    
    debounceRef.current = setTimeout(() => {
      searchAddress(query);
    }, 300);
  };

  const selectSuggestion = (suggestion: AddressSuggestion) => {
    onChange({
      adresse: suggestion.name,
      code_postal: suggestion.postcode,
      ville: suggestion.city,
    });
    setSearchQuery(suggestion.label);
    setCoordinates(suggestion.coordinates);
    setShowSuggestions(false);
    setSuggestions([]);
  };

  // Geocode when manual fields change
  const geocodeAddress = async () => {
    if (value.adresse && value.code_postal && value.ville) {
      const query = `${value.adresse} ${value.code_postal} ${value.ville}`;
      try {
        const response = await fetch(
          `https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(query)}&limit=1`
        );
        const data = await response.json();
        if (data.features && data.features.length > 0) {
          const coords = data.features[0].geometry.coordinates;
          setCoordinates([coords[1], coords[0]]);
        }
      } catch (error) {
        console.error("Erreur de géocodage:", error);
      }
    }
  };

  return (
    <div className="space-y-4" ref={wrapperRef}>
      {/* Search field */}
      <div className="space-y-2">
        <Label htmlFor="address-search" className="flex items-center gap-2">
          <MapPin className="w-4 h-4" />
          Rechercher une adresse
        </Label>
        <div className="relative">
          <Input
            id="address-search"
            value={searchQuery}
            onChange={(e) => handleAddressSearch(e.target.value)}
            placeholder="Tapez une adresse pour rechercher..."
            className="pr-10"
          />
          {isLoading && (
            <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-muted-foreground" />
          )}
          
          {/* Suggestions dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute z-50 w-full mt-1 bg-background border rounded-md shadow-lg max-h-60 overflow-auto">
              {suggestions.map((suggestion, index) => (
                <button
                  key={index}
                  type="button"
                  className="w-full px-4 py-2 text-left hover:bg-accent transition-colors text-sm"
                  onClick={() => selectSuggestion(suggestion)}
                >
                  <div className="font-medium">{suggestion.name}</div>
                  <div className="text-muted-foreground text-xs">{suggestion.context}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Structured fields */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-2 md:col-span-3">
          <Label htmlFor="adresse">Adresse</Label>
          <Input
            id="adresse"
            value={value.adresse}
            onChange={(e) => onChange({ ...value, adresse: e.target.value })}
            onBlur={geocodeAddress}
            placeholder="Numéro et rue"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="code_postal">Code postal</Label>
          <Input
            id="code_postal"
            value={value.code_postal}
            onChange={(e) => onChange({ ...value, code_postal: e.target.value })}
            onBlur={geocodeAddress}
            placeholder="75001"
            maxLength={5}
          />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="ville">Ville</Label>
          <Input
            id="ville"
            value={value.ville}
            onChange={(e) => onChange({ ...value, ville: e.target.value })}
            onBlur={geocodeAddress}
            placeholder="Paris"
          />
        </div>
      </div>

      {/* Mini map */}
      <div className="h-40 rounded-lg overflow-hidden border bg-muted">
        {coordinates ? (
          <MapContainer
            center={coordinates}
            zoom={15}
            style={{ height: "100%", width: "100%" }}
            scrollWheelZoom={false}
            dragging={false}
            zoomControl={false}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <Marker position={coordinates} />
            <MapUpdater center={coordinates} />
          </MapContainer>
        ) : (
          <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
            <MapPin className="w-5 h-5 mr-2" />
            Recherchez une adresse pour afficher la carte
          </div>
        )}
      </div>
    </div>
  );
}
