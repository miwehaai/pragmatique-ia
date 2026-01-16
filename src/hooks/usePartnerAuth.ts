import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { User, Session } from "@supabase/supabase-js";

export type PartnerType = 'apporteur_affaires' | 'consultant_bpi' | 'expert_ia' | 'formateur';

export interface Partner {
  id: string;
  user_id: string;
  type_partenaire: PartnerType;
  nom_complet: string;
  email: string;
  telephone: string | null;
  nom_structure: string | null;
  siret: string | null;
  site_web: string | null;
  adresse: string | null;
  taux_commission: number;
  statut: 'en_attente' | 'actif' | 'suspendu' | 'inactif';
  date_activation: string | null;
  notes_internes: string | null;
  must_change_password: boolean;
  temp_password_created_at: string | null;
  created_at: string;
  updated_at: string;
}

interface PartnerAuthState {
  user: User | null;
  session: Session | null;
  partner: Partner | null;
  isApporteurAffaires: boolean;
  isConsultantBPI: boolean;
  isPartner: boolean;
  isLoading: boolean;
}

export const usePartnerAuth = () => {
  const [state, setState] = useState<PartnerAuthState>({
    user: null,
    session: null,
    partner: null,
    isApporteurAffaires: false,
    isConsultantBPI: false,
    isPartner: false,
    isLoading: true,
  });
  const navigate = useNavigate();
  const isSigningOut = useRef(false);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (isSigningOut.current) {
          return;
        }

        if (event === 'SIGNED_OUT') {
          setState({
            user: null,
            session: null,
            partner: null,
            isApporteurAffaires: false,
            isConsultantBPI: false,
            isPartner: false,
            isLoading: false,
          });
          return;
        }

        setState(prev => ({
          ...prev,
          session,
          user: session?.user ?? null,
        }));

        if (session?.user) {
          setTimeout(() => {
            fetchPartnerProfile(session.user.id);
          }, 0);
        } else {
          setState(prev => ({
            ...prev,
            partner: null,
            isApporteurAffaires: false,
            isConsultantBPI: false,
            isPartner: false,
            isLoading: false,
          }));
        }
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (isSigningOut.current) return;
      
      setState(prev => ({
        ...prev,
        session,
        user: session?.user ?? null,
      }));

      if (session?.user) {
        fetchPartnerProfile(session.user.id);
      } else {
        setState(prev => ({
          ...prev,
          isLoading: false,
        }));
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchPartnerProfile = async (userId: string) => {
    if (isSigningOut.current) return;
    
    try {
      const { data, error } = await supabase
        .from('partenaires')
        .select('*')
        .eq('user_id', userId)
        .eq('statut', 'actif')
        .maybeSingle();

      if (error) {
        console.error('Error fetching partner profile:', error);
        setState(prev => ({
          ...prev,
          partner: null,
          isApporteurAffaires: false,
          isConsultantBPI: false,
          isPartner: false,
          isLoading: false,
        }));
        return;
      }

      if (data) {
        const partner = data as Partner;
        setState(prev => ({
          ...prev,
          partner,
          isApporteurAffaires: partner.type_partenaire === 'apporteur_affaires',
          isConsultantBPI: partner.type_partenaire === 'consultant_bpi',
          isPartner: true,
          isLoading: false,
        }));
      } else {
        setState(prev => ({
          ...prev,
          partner: null,
          isApporteurAffaires: false,
          isConsultantBPI: false,
          isPartner: false,
          isLoading: false,
        }));
      }
    } catch (error) {
      console.error('Error fetching partner profile:', error);
      setState(prev => ({
        ...prev,
        partner: null,
        isApporteurAffaires: false,
        isConsultantBPI: false,
        isPartner: false,
        isLoading: false,
      }));
    }
  };

  const signOut = async () => {
    isSigningOut.current = true;
    
    setState({
      user: null,
      session: null,
      partner: null,
      isApporteurAffaires: false,
      isConsultantBPI: false,
      isPartner: false,
      isLoading: false,
    });
    
    navigate("/");
    
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch (error) {
      console.error('Error signing out:', error);
    }
    
    setTimeout(() => {
      isSigningOut.current = false;
    }, 1000);
  };

  return {
    ...state,
    signOut,
  };
};
