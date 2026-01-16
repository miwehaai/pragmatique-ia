import { useQuery } from "@tanstack/react-query";
import { fetchPDFTemplate, PDFTemplate } from "@/lib/pdfTemplateService";

export function usePDFTemplate(documentType: string | null) {
  return useQuery<PDFTemplate | null>({
    queryKey: ["pdf-template", documentType],
    queryFn: () => documentType ? fetchPDFTemplate(documentType) : Promise.resolve(null),
    enabled: !!documentType,
    staleTime: 5 * 60 * 1000, // 5 minutes cache
    gcTime: 10 * 60 * 1000, // 10 minutes garbage collection
  });
}

export function usePDFTemplates() {
  return useQuery<PDFTemplate[]>({
    queryKey: ["pdf-templates-all"],
    queryFn: async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data, error } = await supabase
        .from("modeles_pdf")
        .select("*")
        .eq("actif", true)
        .order("type_document");
      
      if (error) throw error;
      return (data || []) as unknown as PDFTemplate[];
    },
    staleTime: 5 * 60 * 1000,
  });
}
