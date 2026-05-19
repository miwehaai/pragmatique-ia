export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      acces_projets_bpi: {
        Row: {
          consultant_id: string
          created_at: string
          date_debut: string
          date_fin: string | null
          id: string
          notes: string | null
          projet_id: string
          role_mission: string | null
          updated_at: string
        }
        Insert: {
          consultant_id: string
          created_at?: string
          date_debut?: string
          date_fin?: string | null
          id?: string
          notes?: string | null
          projet_id: string
          role_mission?: string | null
          updated_at?: string
        }
        Update: {
          consultant_id?: string
          created_at?: string
          date_debut?: string
          date_fin?: string | null
          id?: string
          notes?: string | null
          projet_id?: string
          role_mission?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "acces_projets_bpi_consultant_id_fkey"
            columns: ["consultant_id"]
            isOneToOne: false
            referencedRelation: "partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acces_projets_bpi_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projets"
            referencedColumns: ["id"]
          },
        ]
      }
      activations_integration: {
        Row: {
          actif: boolean
          client_id: string
          commentaire: string | null
          created_at: string
          date_activation: string
          id: string
          integration_id: string
          projet_id: string | null
        }
        Insert: {
          actif?: boolean
          client_id: string
          commentaire?: string | null
          created_at?: string
          date_activation?: string
          id?: string
          integration_id: string
          projet_id?: string | null
        }
        Update: {
          actif?: boolean
          client_id?: string
          commentaire?: string | null
          created_at?: string
          date_activation?: string
          id?: string
          integration_id?: string
          projet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activations_integration_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activations_integration_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activations_integration_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "activations_integration_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activations_integration_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projets"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_deliverables: {
        Row: {
          agent_id: string | null
          approved_at: string | null
          approved_by: string | null
          client_id: string | null
          content: string | null
          content_json: Json | null
          created_at: string | null
          crew_id: string | null
          deliverable_type: string
          file_name: string | null
          id: string
          is_approved: boolean | null
          metadata: Json | null
          mime_type: string | null
          operation_id: string | null
          parent_deliverable_id: string | null
          quality_score: number | null
          revision_count: number | null
          storage_path: string | null
          title: string
          updated_at: string | null
        }
        Insert: {
          agent_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          client_id?: string | null
          content?: string | null
          content_json?: Json | null
          created_at?: string | null
          crew_id?: string | null
          deliverable_type: string
          file_name?: string | null
          id?: string
          is_approved?: boolean | null
          metadata?: Json | null
          mime_type?: string | null
          operation_id?: string | null
          parent_deliverable_id?: string | null
          quality_score?: number | null
          revision_count?: number | null
          storage_path?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          agent_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          client_id?: string | null
          content?: string | null
          content_json?: Json | null
          created_at?: string | null
          crew_id?: string | null
          deliverable_type?: string
          file_name?: string | null
          id?: string
          is_approved?: boolean | null
          metadata?: Json | null
          mime_type?: string | null
          operation_id?: string | null
          parent_deliverable_id?: string | null
          quality_score?: number | null
          revision_count?: number | null
          storage_path?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_deliverables_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_deliverables_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_deliverables_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_deliverables_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_deliverables_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_deliverables_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "agent_deliverables_crew_id_fkey"
            columns: ["crew_id"]
            isOneToOne: false
            referencedRelation: "crews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_deliverables_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: false
            referencedRelation: "agent_operations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_deliverables_parent_deliverable_id_fkey"
            columns: ["parent_deliverable_id"]
            isOneToOne: false
            referencedRelation: "agent_deliverables"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_deployments: {
        Row: {
          actif: boolean | null
          agent_type: string
          allow_delegation: boolean | null
          api_key_id: string | null
          auth_config: Json | null
          auth_type: string | null
          autonomous_actions: string[] | null
          backstory_crewai: string | null
          can_generate_images: boolean | null
          can_request_files: boolean | null
          client_id: string | null
          comfyui_workflows: string[] | null
          config_crewai: Json | null
          config_hash: string | null
          created_at: string | null
          crew_deployment_id: string | null
          default_image_style: string | null
          deliverable_types: string[] | null
          deployed_at: string | null
          deployment_target: string | null
          description: string | null
          discovered_context: Json | null
          domaine_fonctionnel: string | null
          endpoint_url: string | null
          expertise_level: string | null
          goal_crewai: string | null
          id: string
          image_generation_enabled: boolean | null
          image_quality_preset: string | null
          instructions: string | null
          killswitch_activated: boolean | null
          killswitch_activated_at: string | null
          killswitch_reason: string | null
          last_sync_at: string | null
          learning_config: Json | null
          learning_enabled: boolean | null
          limites: string | null
          max_iter: number | null
          max_rpm: number | null
          memory_config: Json | null
          memory_type: string | null
          mission: string | null
          modalities: string[] | null
          niveau: number | null
          nom: string
          notes: string | null
          ordre_dans_parent: number | null
          output_format: string | null
          parent_deployment_id: string | null
          prenom: string | null
          projet_id: string | null
          quality_standards: Json | null
          required_context: string[] | null
          requires_human_validation: boolean | null
          role_crewai: string | null
          source_agent_id: string
          source_version: string | null
          sources_donnees: string | null
          status: string | null
          sync_error: string | null
          sync_status: string | null
          technical_config: Json | null
          tools_crewai: Json | null
          updated_at: string | null
          use_memory: boolean | null
          validation_types: string[] | null
          vision_enabled: boolean | null
          vision_instructions: string | null
          vision_model: string | null
        }
        Insert: {
          actif?: boolean | null
          agent_type?: string
          allow_delegation?: boolean | null
          api_key_id?: string | null
          auth_config?: Json | null
          auth_type?: string | null
          autonomous_actions?: string[] | null
          backstory_crewai?: string | null
          can_generate_images?: boolean | null
          can_request_files?: boolean | null
          client_id?: string | null
          comfyui_workflows?: string[] | null
          config_crewai?: Json | null
          config_hash?: string | null
          created_at?: string | null
          crew_deployment_id?: string | null
          default_image_style?: string | null
          deliverable_types?: string[] | null
          deployed_at?: string | null
          deployment_target?: string | null
          description?: string | null
          discovered_context?: Json | null
          domaine_fonctionnel?: string | null
          endpoint_url?: string | null
          expertise_level?: string | null
          goal_crewai?: string | null
          id?: string
          image_generation_enabled?: boolean | null
          image_quality_preset?: string | null
          instructions?: string | null
          killswitch_activated?: boolean | null
          killswitch_activated_at?: string | null
          killswitch_reason?: string | null
          last_sync_at?: string | null
          learning_config?: Json | null
          learning_enabled?: boolean | null
          limites?: string | null
          max_iter?: number | null
          max_rpm?: number | null
          memory_config?: Json | null
          memory_type?: string | null
          mission?: string | null
          modalities?: string[] | null
          niveau?: number | null
          nom: string
          notes?: string | null
          ordre_dans_parent?: number | null
          output_format?: string | null
          parent_deployment_id?: string | null
          prenom?: string | null
          projet_id?: string | null
          quality_standards?: Json | null
          required_context?: string[] | null
          requires_human_validation?: boolean | null
          role_crewai?: string | null
          source_agent_id: string
          source_version?: string | null
          sources_donnees?: string | null
          status?: string | null
          sync_error?: string | null
          sync_status?: string | null
          technical_config?: Json | null
          tools_crewai?: Json | null
          updated_at?: string | null
          use_memory?: boolean | null
          validation_types?: string[] | null
          vision_enabled?: boolean | null
          vision_instructions?: string | null
          vision_model?: string | null
        }
        Update: {
          actif?: boolean | null
          agent_type?: string
          allow_delegation?: boolean | null
          api_key_id?: string | null
          auth_config?: Json | null
          auth_type?: string | null
          autonomous_actions?: string[] | null
          backstory_crewai?: string | null
          can_generate_images?: boolean | null
          can_request_files?: boolean | null
          client_id?: string | null
          comfyui_workflows?: string[] | null
          config_crewai?: Json | null
          config_hash?: string | null
          created_at?: string | null
          crew_deployment_id?: string | null
          default_image_style?: string | null
          deliverable_types?: string[] | null
          deployed_at?: string | null
          deployment_target?: string | null
          description?: string | null
          discovered_context?: Json | null
          domaine_fonctionnel?: string | null
          endpoint_url?: string | null
          expertise_level?: string | null
          goal_crewai?: string | null
          id?: string
          image_generation_enabled?: boolean | null
          image_quality_preset?: string | null
          instructions?: string | null
          killswitch_activated?: boolean | null
          killswitch_activated_at?: string | null
          killswitch_reason?: string | null
          last_sync_at?: string | null
          learning_config?: Json | null
          learning_enabled?: boolean | null
          limites?: string | null
          max_iter?: number | null
          max_rpm?: number | null
          memory_config?: Json | null
          memory_type?: string | null
          mission?: string | null
          modalities?: string[] | null
          niveau?: number | null
          nom?: string
          notes?: string | null
          ordre_dans_parent?: number | null
          output_format?: string | null
          parent_deployment_id?: string | null
          prenom?: string | null
          projet_id?: string | null
          quality_standards?: Json | null
          required_context?: string[] | null
          requires_human_validation?: boolean | null
          role_crewai?: string | null
          source_agent_id?: string
          source_version?: string | null
          sources_donnees?: string | null
          status?: string | null
          sync_error?: string | null
          sync_status?: string | null
          technical_config?: Json | null
          tools_crewai?: Json | null
          updated_at?: string | null
          use_memory?: boolean | null
          validation_types?: string[] | null
          vision_enabled?: boolean | null
          vision_instructions?: string | null
          vision_model?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_deployments_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "cles_api"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_deployments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_deployments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_deployments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "agent_deployments_crew_deployment_id_fkey"
            columns: ["crew_deployment_id"]
            isOneToOne: false
            referencedRelation: "crew_deployments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_deployments_parent_deployment_id_fkey"
            columns: ["parent_deployment_id"]
            isOneToOne: false
            referencedRelation: "agent_deployments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_deployments_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_deployments_source_agent_id_fkey"
            columns: ["source_agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_deployments_source_agent_id_fkey"
            columns: ["source_agent_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_deployments_source_agent_id_fkey"
            columns: ["source_agent_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_learnings: {
        Row: {
          agent_id: string | null
          category: string | null
          client_id: string | null
          confidence_score: number | null
          content: string
          context: Json | null
          created_at: string | null
          deployment_id: string | null
          expires_at: string | null
          failure_count: number | null
          id: string
          is_active: boolean | null
          learning_type: string
          source_operation_id: string | null
          success_count: number | null
          updated_at: string | null
        }
        Insert: {
          agent_id?: string | null
          category?: string | null
          client_id?: string | null
          confidence_score?: number | null
          content: string
          context?: Json | null
          created_at?: string | null
          deployment_id?: string | null
          expires_at?: string | null
          failure_count?: number | null
          id?: string
          is_active?: boolean | null
          learning_type?: string
          source_operation_id?: string | null
          success_count?: number | null
          updated_at?: string | null
        }
        Update: {
          agent_id?: string | null
          category?: string | null
          client_id?: string | null
          confidence_score?: number | null
          content?: string
          context?: Json | null
          created_at?: string | null
          deployment_id?: string | null
          expires_at?: string | null
          failure_count?: number | null
          id?: string
          is_active?: boolean | null
          learning_type?: string
          source_operation_id?: string | null
          success_count?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_learnings_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_learnings_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_learnings_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_learnings_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_learnings_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_learnings_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "agent_learnings_deployment_id_fkey"
            columns: ["deployment_id"]
            isOneToOne: false
            referencedRelation: "agent_deployments"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_memory_sessions: {
        Row: {
          agent_id: string | null
          client_id: string | null
          context_summary: string | null
          deployment_id: string | null
          expires_at: string | null
          id: string
          is_active: boolean | null
          last_activity_at: string | null
          messages: Json | null
          metadata: Json | null
          session_type: string | null
          started_at: string | null
          user_identifier: string | null
        }
        Insert: {
          agent_id?: string | null
          client_id?: string | null
          context_summary?: string | null
          deployment_id?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          last_activity_at?: string | null
          messages?: Json | null
          metadata?: Json | null
          session_type?: string | null
          started_at?: string | null
          user_identifier?: string | null
        }
        Update: {
          agent_id?: string | null
          client_id?: string | null
          context_summary?: string | null
          deployment_id?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          last_activity_at?: string | null
          messages?: Json | null
          metadata?: Json | null
          session_type?: string | null
          started_at?: string | null
          user_identifier?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_memory_sessions_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_memory_sessions_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_memory_sessions_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_memory_sessions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_memory_sessions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_memory_sessions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "agent_memory_sessions_deployment_id_fkey"
            columns: ["deployment_id"]
            isOneToOne: false
            referencedRelation: "agent_deployments"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_missions: {
        Row: {
          actif: boolean | null
          agent_id: string | null
          client_id: string | null
          created_at: string
          crew_id: string | null
          derniere_execution: string | null
          description: string | null
          etapes_json: Json | null
          id: string
          instructions_personnalisees: string | null
          nom: string
          objectif: string | null
          outils_actives: string[] | null
          planification_cron: string | null
          priorite: number | null
          prochaine_execution: string | null
          template_id: string | null
          updated_at: string
          variables_config: Json | null
        }
        Insert: {
          actif?: boolean | null
          agent_id?: string | null
          client_id?: string | null
          created_at?: string
          crew_id?: string | null
          derniere_execution?: string | null
          description?: string | null
          etapes_json?: Json | null
          id?: string
          instructions_personnalisees?: string | null
          nom: string
          objectif?: string | null
          outils_actives?: string[] | null
          planification_cron?: string | null
          priorite?: number | null
          prochaine_execution?: string | null
          template_id?: string | null
          updated_at?: string
          variables_config?: Json | null
        }
        Update: {
          actif?: boolean | null
          agent_id?: string | null
          client_id?: string | null
          created_at?: string
          crew_id?: string | null
          derniere_execution?: string | null
          description?: string | null
          etapes_json?: Json | null
          id?: string
          instructions_personnalisees?: string | null
          nom?: string
          objectif?: string | null
          outils_actives?: string[] | null
          planification_cron?: string | null
          priorite?: number | null
          prochaine_execution?: string | null
          template_id?: string | null
          updated_at?: string
          variables_config?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_missions_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_missions_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_missions_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_missions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_missions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_missions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "agent_missions_crew_id_fkey"
            columns: ["crew_id"]
            isOneToOne: false
            referencedRelation: "crews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_missions_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "mission_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_model_configs: {
        Row: {
          agent_id: string
          created_at: string | null
          custom_params: Json | null
          gpu_priority: number | null
          id: string
          is_primary: boolean | null
          model_id: string
          timeout_seconds: number | null
        }
        Insert: {
          agent_id: string
          created_at?: string | null
          custom_params?: Json | null
          gpu_priority?: number | null
          id?: string
          is_primary?: boolean | null
          model_id: string
          timeout_seconds?: number | null
        }
        Update: {
          agent_id?: string
          created_at?: string | null
          custom_params?: Json | null
          gpu_priority?: number | null
          id?: string
          is_primary?: boolean | null
          model_id?: string
          timeout_seconds?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_model_configs_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_model_configs_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_model_configs_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_model_configs_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "gpu_models"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_operations: {
        Row: {
          agent_id: string | null
          client_id: string | null
          completed_at: string | null
          created_at: string
          crew_id: string | null
          deployment_id: string | null
          duration_ms: number | null
          endpoint_called: string | null
          error_message: string | null
          error_stack: string | null
          id: string
          input_data: Json | null
          ip_address: string | null
          model_used: string | null
          operation_type: string
          output_data: Json | null
          started_at: string
          status: string
          tokens_input: number | null
          tokens_output: number | null
          tokens_used: number | null
          tool_name: string | null
          user_agent: string | null
        }
        Insert: {
          agent_id?: string | null
          client_id?: string | null
          completed_at?: string | null
          created_at?: string
          crew_id?: string | null
          deployment_id?: string | null
          duration_ms?: number | null
          endpoint_called?: string | null
          error_message?: string | null
          error_stack?: string | null
          id?: string
          input_data?: Json | null
          ip_address?: string | null
          model_used?: string | null
          operation_type: string
          output_data?: Json | null
          started_at?: string
          status?: string
          tokens_input?: number | null
          tokens_output?: number | null
          tokens_used?: number | null
          tool_name?: string | null
          user_agent?: string | null
        }
        Update: {
          agent_id?: string | null
          client_id?: string | null
          completed_at?: string | null
          created_at?: string
          crew_id?: string | null
          deployment_id?: string | null
          duration_ms?: number | null
          endpoint_called?: string | null
          error_message?: string | null
          error_stack?: string | null
          id?: string
          input_data?: Json | null
          ip_address?: string | null
          model_used?: string | null
          operation_type?: string
          output_data?: Json | null
          started_at?: string
          status?: string
          tokens_input?: number | null
          tokens_output?: number | null
          tokens_used?: number | null
          tool_name?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_operations_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_operations_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_operations_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_operations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_operations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_operations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "agent_operations_crew_id_fkey"
            columns: ["crew_id"]
            isOneToOne: false
            referencedRelation: "crews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_operations_deployment_id_fkey"
            columns: ["deployment_id"]
            isOneToOne: false
            referencedRelation: "agent_deployments"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_question_templates: {
        Row: {
          actif: boolean | null
          agent_id: string | null
          category: string
          created_at: string | null
          id: string
          options: Json | null
          ordre: number | null
          question_text: string
          question_type: string | null
          required: boolean | null
          trigger_context: string | null
        }
        Insert: {
          actif?: boolean | null
          agent_id?: string | null
          category: string
          created_at?: string | null
          id?: string
          options?: Json | null
          ordre?: number | null
          question_text: string
          question_type?: string | null
          required?: boolean | null
          trigger_context?: string | null
        }
        Update: {
          actif?: boolean | null
          agent_id?: string | null
          category?: string
          created_at?: string | null
          id?: string
          options?: Json | null
          ordre?: number | null
          question_text?: string
          question_type?: string | null
          required?: boolean | null
          trigger_context?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_question_templates_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_question_templates_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_question_templates_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_questions: {
        Row: {
          agent_id: string | null
          answered_at: string | null
          context_key: string | null
          created_at: string | null
          id: string
          operation_id: string | null
          options: Json | null
          question_text: string
          question_type: string | null
          required: boolean | null
          response_file_id: string | null
          response_text: string | null
        }
        Insert: {
          agent_id?: string | null
          answered_at?: string | null
          context_key?: string | null
          created_at?: string | null
          id?: string
          operation_id?: string | null
          options?: Json | null
          question_text: string
          question_type?: string | null
          required?: boolean | null
          response_file_id?: string | null
          response_text?: string | null
        }
        Update: {
          agent_id?: string | null
          answered_at?: string | null
          context_key?: string | null
          created_at?: string | null
          id?: string
          operation_id?: string | null
          options?: Json | null
          question_text?: string
          question_type?: string | null
          required?: boolean | null
          response_file_id?: string | null
          response_text?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_questions_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_questions_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_questions_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_questions_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: false
            referencedRelation: "agent_operations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_questions_response_file_id_fkey"
            columns: ["response_file_id"]
            isOneToOne: false
            referencedRelation: "conversation_attachments"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_status: {
        Row: {
          agent_id: string | null
          avg_response_time_ms: number | null
          client_id: string | null
          created_at: string
          current_load: number | null
          deployment_id: string | null
          endpoint_url: string | null
          error_rate_percent: number | null
          id: string
          last_error: string | null
          last_error_at: string | null
          last_heartbeat: string | null
          server_type: string | null
          status: string
          total_requests_today: number | null
          updated_at: string
        }
        Insert: {
          agent_id?: string | null
          avg_response_time_ms?: number | null
          client_id?: string | null
          created_at?: string
          current_load?: number | null
          deployment_id?: string | null
          endpoint_url?: string | null
          error_rate_percent?: number | null
          id?: string
          last_error?: string | null
          last_error_at?: string | null
          last_heartbeat?: string | null
          server_type?: string | null
          status?: string
          total_requests_today?: number | null
          updated_at?: string
        }
        Update: {
          agent_id?: string | null
          avg_response_time_ms?: number | null
          client_id?: string | null
          created_at?: string
          current_load?: number | null
          deployment_id?: string | null
          endpoint_url?: string | null
          error_rate_percent?: number | null
          id?: string
          last_error?: string | null
          last_error_at?: string | null
          last_heartbeat?: string | null
          server_type?: string | null
          status?: string
          total_requests_today?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_status_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: true
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_status_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: true
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_status_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: true
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_status_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_status_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_status_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "agent_status_deployment_id_fkey"
            columns: ["deployment_id"]
            isOneToOne: true
            referencedRelation: "agent_deployments"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_sub_agents: {
        Row: {
          agent_id: string
          created_at: string | null
          custom_instructions: string | null
          id: string
          is_active: boolean | null
          priority: number | null
          sub_agent_id: string
        }
        Insert: {
          agent_id: string
          created_at?: string | null
          custom_instructions?: string | null
          id?: string
          is_active?: boolean | null
          priority?: number | null
          sub_agent_id: string
        }
        Update: {
          agent_id?: string
          created_at?: string | null
          custom_instructions?: string | null
          id?: string
          is_active?: boolean | null
          priority?: number | null
          sub_agent_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_sub_agents_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_sub_agents_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_sub_agents_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_sub_agents_sub_agent_id_fkey"
            columns: ["sub_agent_id"]
            isOneToOne: false
            referencedRelation: "sub_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      agents: {
        Row: {
          actif: boolean | null
          agent_type: string
          allow_delegation: boolean | null
          autonomous_actions: string[] | null
          backstory_crewai: string | null
          can_generate_images: boolean | null
          can_request_files: boolean | null
          categorie: string | null
          comfyui_workflows: string[] | null
          config_crewai: Json | null
          created_at: string
          created_by: string | null
          default_image_style: string | null
          deliverable_types: string[] | null
          deployment_config: Json | null
          description: string | null
          domaine_fonctionnel: string | null
          est_public: boolean | null
          est_template: boolean | null
          expertise_level: string | null
          goal_crewai: string | null
          guardrails_config: Json | null
          icon_name: string | null
          id: string
          image_generation_enabled: boolean | null
          image_quality_preset: string | null
          instructions: string | null
          knowledge_sources: Json | null
          learning_config: Json | null
          learning_enabled: boolean | null
          limites: string | null
          max_iter: number | null
          max_rpm: number | null
          memory_config: Json | null
          memory_sharing: string | null
          memory_type: string | null
          mission: string | null
          modalities: string[] | null
          niveau: number | null
          nom: string
          nom_agent: string | null
          ordre_dans_parent: number | null
          output_format: string | null
          parent_agent_id: string | null
          prenom: string | null
          quality_standards: Json | null
          required_context: string[] | null
          requires_human_validation: boolean | null
          role_crewai: string | null
          sources_donnees: string | null
          tools_crewai: Json | null
          updated_at: string
          usage_type: string
          use_memory: boolean | null
          validation_types: string[] | null
          version: string | null
          video_generation_enabled: boolean | null
          video_model: string | null
          vision_enabled: boolean | null
          vision_instructions: string | null
          vision_model: string | null
          workflow_config: Json | null
        }
        Insert: {
          actif?: boolean | null
          agent_type?: string
          allow_delegation?: boolean | null
          autonomous_actions?: string[] | null
          backstory_crewai?: string | null
          can_generate_images?: boolean | null
          can_request_files?: boolean | null
          categorie?: string | null
          comfyui_workflows?: string[] | null
          config_crewai?: Json | null
          created_at?: string
          created_by?: string | null
          default_image_style?: string | null
          deliverable_types?: string[] | null
          deployment_config?: Json | null
          description?: string | null
          domaine_fonctionnel?: string | null
          est_public?: boolean | null
          est_template?: boolean | null
          expertise_level?: string | null
          goal_crewai?: string | null
          guardrails_config?: Json | null
          icon_name?: string | null
          id?: string
          image_generation_enabled?: boolean | null
          image_quality_preset?: string | null
          instructions?: string | null
          knowledge_sources?: Json | null
          learning_config?: Json | null
          learning_enabled?: boolean | null
          limites?: string | null
          max_iter?: number | null
          max_rpm?: number | null
          memory_config?: Json | null
          memory_sharing?: string | null
          memory_type?: string | null
          mission?: string | null
          modalities?: string[] | null
          niveau?: number | null
          nom: string
          nom_agent?: string | null
          ordre_dans_parent?: number | null
          output_format?: string | null
          parent_agent_id?: string | null
          prenom?: string | null
          quality_standards?: Json | null
          required_context?: string[] | null
          requires_human_validation?: boolean | null
          role_crewai?: string | null
          sources_donnees?: string | null
          tools_crewai?: Json | null
          updated_at?: string
          usage_type?: string
          use_memory?: boolean | null
          validation_types?: string[] | null
          version?: string | null
          video_generation_enabled?: boolean | null
          video_model?: string | null
          vision_enabled?: boolean | null
          vision_instructions?: string | null
          vision_model?: string | null
          workflow_config?: Json | null
        }
        Update: {
          actif?: boolean | null
          agent_type?: string
          allow_delegation?: boolean | null
          autonomous_actions?: string[] | null
          backstory_crewai?: string | null
          can_generate_images?: boolean | null
          can_request_files?: boolean | null
          categorie?: string | null
          comfyui_workflows?: string[] | null
          config_crewai?: Json | null
          created_at?: string
          created_by?: string | null
          default_image_style?: string | null
          deliverable_types?: string[] | null
          deployment_config?: Json | null
          description?: string | null
          domaine_fonctionnel?: string | null
          est_public?: boolean | null
          est_template?: boolean | null
          expertise_level?: string | null
          goal_crewai?: string | null
          guardrails_config?: Json | null
          icon_name?: string | null
          id?: string
          image_generation_enabled?: boolean | null
          image_quality_preset?: string | null
          instructions?: string | null
          knowledge_sources?: Json | null
          learning_config?: Json | null
          learning_enabled?: boolean | null
          limites?: string | null
          max_iter?: number | null
          max_rpm?: number | null
          memory_config?: Json | null
          memory_sharing?: string | null
          memory_type?: string | null
          mission?: string | null
          modalities?: string[] | null
          niveau?: number | null
          nom?: string
          nom_agent?: string | null
          ordre_dans_parent?: number | null
          output_format?: string | null
          parent_agent_id?: string | null
          prenom?: string | null
          quality_standards?: Json | null
          required_context?: string[] | null
          requires_human_validation?: boolean | null
          role_crewai?: string | null
          sources_donnees?: string | null
          tools_crewai?: Json | null
          updated_at?: string
          usage_type?: string
          use_memory?: boolean | null
          validation_types?: string[] | null
          version?: string | null
          video_generation_enabled?: boolean | null
          video_model?: string | null
          vision_enabled?: boolean | null
          vision_instructions?: string | null
          vision_model?: string | null
          workflow_config?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "agents_parent_agent_id_fkey"
            columns: ["parent_agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agents_parent_agent_id_fkey"
            columns: ["parent_agent_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agents_parent_agent_id_fkey"
            columns: ["parent_agent_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
        ]
      }
      agents_ia: {
        Row: {
          actif: boolean
          allow_delegation: boolean | null
          backstory_crewai: string | null
          config_crewai: Json | null
          created_at: string
          date_mise_en_production: string | null
          est_assistant_portail: boolean
          goal_crewai: string | null
          id: string
          instructions: string | null
          internal_agent_id: string | null
          lien_interface: string | null
          limites: string | null
          max_iter: number | null
          max_rpm: number | null
          mission: string | null
          nom_agent: string
          prenom: string | null
          projet_id: string
          role_crewai: string | null
          sources_donnees: string | null
          tools_crewai: Json | null
          updated_at: string
          utilisateurs_finaux: string | null
          variables: string | null
          version: string | null
        }
        Insert: {
          actif?: boolean
          allow_delegation?: boolean | null
          backstory_crewai?: string | null
          config_crewai?: Json | null
          created_at?: string
          date_mise_en_production?: string | null
          est_assistant_portail?: boolean
          goal_crewai?: string | null
          id?: string
          instructions?: string | null
          internal_agent_id?: string | null
          lien_interface?: string | null
          limites?: string | null
          max_iter?: number | null
          max_rpm?: number | null
          mission?: string | null
          nom_agent: string
          prenom?: string | null
          projet_id: string
          role_crewai?: string | null
          sources_donnees?: string | null
          tools_crewai?: Json | null
          updated_at?: string
          utilisateurs_finaux?: string | null
          variables?: string | null
          version?: string | null
        }
        Update: {
          actif?: boolean
          allow_delegation?: boolean | null
          backstory_crewai?: string | null
          config_crewai?: Json | null
          created_at?: string
          date_mise_en_production?: string | null
          est_assistant_portail?: boolean
          goal_crewai?: string | null
          id?: string
          instructions?: string | null
          internal_agent_id?: string | null
          lien_interface?: string | null
          limites?: string | null
          max_iter?: number | null
          max_rpm?: number | null
          mission?: string | null
          nom_agent?: string
          prenom?: string | null
          projet_id?: string
          role_crewai?: string | null
          sources_donnees?: string | null
          tools_crewai?: Json | null
          updated_at?: string
          utilisateurs_finaux?: string | null
          variables?: string | null
          version?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agents_ia_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projets"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_artifacts: {
        Row: {
          artifact_type: string
          client_id: string | null
          conversation_id: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          generation_params: Json | null
          generation_time_ms: number | null
          id: string
          input_bucket: string | null
          input_path: string | null
          message_id: string | null
          negative_prompt: string | null
          output_bucket: string | null
          output_path: string | null
          payload: Json | null
          preview_url: string | null
          prompt: string | null
          review_comment: string | null
          review_decision: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision_count: number | null
          status: string
          thumbnail_url: string | null
          title: string | null
          updated_at: string | null
        }
        Insert: {
          artifact_type: string
          client_id?: string | null
          conversation_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          generation_params?: Json | null
          generation_time_ms?: number | null
          id?: string
          input_bucket?: string | null
          input_path?: string | null
          message_id?: string | null
          negative_prompt?: string | null
          output_bucket?: string | null
          output_path?: string | null
          payload?: Json | null
          preview_url?: string | null
          prompt?: string | null
          review_comment?: string | null
          review_decision?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision_count?: number | null
          status?: string
          thumbnail_url?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Update: {
          artifact_type?: string
          client_id?: string | null
          conversation_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          generation_params?: Json | null
          generation_time_ms?: number | null
          id?: string
          input_bucket?: string | null
          input_path?: string | null
          message_id?: string | null
          negative_prompt?: string | null
          output_bucket?: string | null
          output_path?: string | null
          payload?: Json | null
          preview_url?: string | null
          prompt?: string | null
          review_comment?: string | null
          review_decision?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision_count?: number | null
          status?: string
          thumbnail_url?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_artifacts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_artifacts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_artifacts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "ai_artifacts_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "copilot_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_artifacts_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "copilot_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_reviews: {
        Row: {
          artifact_id: string
          comment: string | null
          created_at: string | null
          decision: string
          id: string
          metadata: Json | null
          reviewer_id: string
        }
        Insert: {
          artifact_id: string
          comment?: string | null
          created_at?: string | null
          decision: string
          id?: string
          metadata?: Json | null
          reviewer_id: string
        }
        Update: {
          artifact_id?: string
          comment?: string | null
          created_at?: string | null
          decision?: string
          id?: string
          metadata?: Json | null
          reviewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_reviews_artifact_id_fkey"
            columns: ["artifact_id"]
            isOneToOne: false
            referencedRelation: "ai_artifacts"
            referencedColumns: ["id"]
          },
        ]
      }
      aides_documents: {
        Row: {
          aide_id: string
          created_at: string
          date_accord: string | null
          date_demande: string | null
          date_versement: string | null
          document_id: string
          id: string
          montant: number
          notes: string | null
          numero_dossier: string | null
          statut: string
          updated_at: string
          versee_a: string
        }
        Insert: {
          aide_id: string
          created_at?: string
          date_accord?: string | null
          date_demande?: string | null
          date_versement?: string | null
          document_id: string
          id?: string
          montant: number
          notes?: string | null
          numero_dossier?: string | null
          statut?: string
          updated_at?: string
          versee_a: string
        }
        Update: {
          aide_id?: string
          created_at?: string
          date_accord?: string | null
          date_demande?: string | null
          date_versement?: string | null
          document_id?: string
          id?: string
          montant?: number
          notes?: string | null
          numero_dossier?: string | null
          statut?: string
          updated_at?: string
          versee_a?: string
        }
        Relationships: [
          {
            foreignKeyName: "aides_documents_aide_id_fkey"
            columns: ["aide_id"]
            isOneToOne: false
            referencedRelation: "aides_subventions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aides_documents_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      aides_subventions: {
        Row: {
          actif: boolean
          code: string
          conditions_eligibilite: string | null
          created_at: string
          description: string | null
          documents_requis: string[] | null
          id: string
          montant_fixe: number | null
          nom: string
          organisme: string
          plafond: number | null
          pourcentage_max: number | null
          type_beneficiaire: string
          updated_at: string
          url_info: string | null
        }
        Insert: {
          actif?: boolean
          code: string
          conditions_eligibilite?: string | null
          created_at?: string
          description?: string | null
          documents_requis?: string[] | null
          id?: string
          montant_fixe?: number | null
          nom: string
          organisme: string
          plafond?: number | null
          pourcentage_max?: number | null
          type_beneficiaire?: string
          updated_at?: string
          url_info?: string | null
        }
        Update: {
          actif?: boolean
          code?: string
          conditions_eligibilite?: string | null
          created_at?: string
          description?: string | null
          documents_requis?: string[] | null
          id?: string
          montant_fixe?: number | null
          nom?: string
          organisme?: string
          plafond?: number | null
          pourcentage_max?: number | null
          type_beneficiaire?: string
          updated_at?: string
          url_info?: string | null
        }
        Relationships: []
      }
      api_request_logs: {
        Row: {
          api_key_id: string
          created_at: string | null
          endpoint: string
          id: string
          method: string
          response_time_ms: number | null
          status_code: number | null
        }
        Insert: {
          api_key_id: string
          created_at?: string | null
          endpoint: string
          id?: string
          method: string
          response_time_ms?: number | null
          status_code?: number | null
        }
        Update: {
          api_key_id?: string
          created_at?: string | null
          endpoint?: string
          id?: string
          method?: string
          response_time_ms?: number | null
          status_code?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "api_request_logs_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "cles_api"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_signatures: {
        Row: {
          action: string
          created_at: string | null
          demande_signature_id: string | null
          id: string
          ip_address: string | null
          metadata: Json | null
          user_agent: string | null
        }
        Insert: {
          action: string
          created_at?: string | null
          demande_signature_id?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          user_agent?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          demande_signature_id?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_signatures_demande_signature_id_fkey"
            columns: ["demande_signature_id"]
            isOneToOne: false
            referencedRelation: "demandes_signature"
            referencedColumns: ["id"]
          },
        ]
      }
      avancements_projet: {
        Row: {
          commentaire: string | null
          created_at: string
          date_debut: string | null
          date_fin: string | null
          etape_id: string
          id: string
          projet_id: string
          statut: Database["public"]["Enums"]["etape_statut"]
          updated_at: string
        }
        Insert: {
          commentaire?: string | null
          created_at?: string
          date_debut?: string | null
          date_fin?: string | null
          etape_id: string
          id?: string
          projet_id: string
          statut?: Database["public"]["Enums"]["etape_statut"]
          updated_at?: string
        }
        Update: {
          commentaire?: string | null
          created_at?: string
          date_debut?: string | null
          date_fin?: string | null
          etape_id?: string
          id?: string
          projet_id?: string
          statut?: Database["public"]["Enums"]["etape_statut"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "avancements_projet_etape_id_fkey"
            columns: ["etape_id"]
            isOneToOne: false
            referencedRelation: "etapes_accompagnement"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avancements_projet_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projets"
            referencedColumns: ["id"]
          },
        ]
      }
      badges: {
        Row: {
          categorie: string
          code: string
          condition_type: string
          condition_value: number | null
          couleur: string
          created_at: string
          description: string | null
          icone: string
          id: string
          nom: string
          points_requis: number | null
        }
        Insert: {
          categorie?: string
          code: string
          condition_type: string
          condition_value?: number | null
          couleur?: string
          created_at?: string
          description?: string | null
          icone?: string
          id?: string
          nom: string
          points_requis?: number | null
        }
        Update: {
          categorie?: string
          code?: string
          condition_type?: string
          condition_value?: number | null
          couleur?: string
          created_at?: string
          description?: string | null
          icone?: string
          id?: string
          nom?: string
          points_requis?: number | null
        }
        Relationships: []
      }
      badges_utilisateur: {
        Row: {
          badge_id: string
          date_obtention: string
          id: string
          utilisateur_id: string
        }
        Insert: {
          badge_id: string
          date_obtention?: string
          id?: string
          utilisateur_id: string
        }
        Update: {
          badge_id?: string
          date_obtention?: string
          id?: string
          utilisateur_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "badges_utilisateur_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "badges_utilisateur_utilisateur_id_fkey"
            columns: ["utilisateur_id"]
            isOneToOne: false
            referencedRelation: "utilisateurs_client"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_posts: {
        Row: {
          auteur: string | null
          categorie: string | null
          contenu: string
          created_at: string
          date_publication: string | null
          extrait: string | null
          id: string
          image_url: string | null
          meta_description: string | null
          meta_title: string | null
          publie: boolean | null
          slug: string
          tags: string[] | null
          temps_lecture_minutes: number | null
          titre: string
          updated_at: string
          vues: number | null
        }
        Insert: {
          auteur?: string | null
          categorie?: string | null
          contenu: string
          created_at?: string
          date_publication?: string | null
          extrait?: string | null
          id?: string
          image_url?: string | null
          meta_description?: string | null
          meta_title?: string | null
          publie?: boolean | null
          slug: string
          tags?: string[] | null
          temps_lecture_minutes?: number | null
          titre: string
          updated_at?: string
          vues?: number | null
        }
        Update: {
          auteur?: string | null
          categorie?: string | null
          contenu?: string
          created_at?: string
          date_publication?: string | null
          extrait?: string | null
          id?: string
          image_url?: string | null
          meta_description?: string | null
          meta_title?: string | null
          publie?: boolean | null
          slug?: string
          tags?: string[] | null
          temps_lecture_minutes?: number | null
          titre?: string
          updated_at?: string
          vues?: number | null
        }
        Relationships: []
      }
      charges_auto_sources: {
        Row: {
          charge_id: string | null
          config: Json | null
          created_at: string
          id: string
          last_amount: number | null
          last_sync_at: string | null
          source_id: string | null
          source_type: string
          sync_enabled: boolean | null
          updated_at: string
        }
        Insert: {
          charge_id?: string | null
          config?: Json | null
          created_at?: string
          id?: string
          last_amount?: number | null
          last_sync_at?: string | null
          source_id?: string | null
          source_type: string
          sync_enabled?: boolean | null
          updated_at?: string
        }
        Update: {
          charge_id?: string | null
          config?: Json | null
          created_at?: string
          id?: string
          last_amount?: number | null
          last_sync_at?: string | null
          source_id?: string | null
          source_type?: string
          sync_enabled?: boolean | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "charges_auto_sources_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "charges_societe"
            referencedColumns: ["id"]
          },
        ]
      }
      charges_societe: {
        Row: {
          actif: boolean | null
          auto_sync: boolean | null
          categorie: string
          created_at: string
          date_debut: string | null
          date_echeance: string | null
          date_fin: string | null
          description: string | null
          external_id: string | null
          external_source: string | null
          fournisseur: string | null
          fournisseur_id: string | null
          frequence: string | null
          id: string
          libelle: string
          montant: number
          notes: string | null
          reference_contrat: string | null
          type_charge: string
          updated_at: string
        }
        Insert: {
          actif?: boolean | null
          auto_sync?: boolean | null
          categorie: string
          created_at?: string
          date_debut?: string | null
          date_echeance?: string | null
          date_fin?: string | null
          description?: string | null
          external_id?: string | null
          external_source?: string | null
          fournisseur?: string | null
          fournisseur_id?: string | null
          frequence?: string | null
          id?: string
          libelle: string
          montant: number
          notes?: string | null
          reference_contrat?: string | null
          type_charge: string
          updated_at?: string
        }
        Update: {
          actif?: boolean | null
          auto_sync?: boolean | null
          categorie?: string
          created_at?: string
          date_debut?: string | null
          date_echeance?: string | null
          date_fin?: string | null
          description?: string | null
          external_id?: string | null
          external_source?: string | null
          fournisseur?: string | null
          fournisseur_id?: string | null
          frequence?: string | null
          id?: string
          libelle?: string
          montant?: number
          notes?: string | null
          reference_contrat?: string | null
          type_charge?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "charges_societe_fournisseur_id_fkey"
            columns: ["fournisseur_id"]
            isOneToOne: false
            referencedRelation: "fournisseurs"
            referencedColumns: ["id"]
          },
        ]
      }
      cles_api: {
        Row: {
          active: boolean
          agent_id: string | null
          auto_renew: boolean | null
          auto_renew_days: number | null
          bloque_admin: boolean | null
          bloque_par: string | null
          cle: string
          client_id: string
          commentaire: string | null
          created_at: string
          crew_id: string | null
          date_blocage: string | null
          date_expiration: string
          date_generation: string
          id: string
          last_used_at: string | null
          motif_blocage: string | null
          notification_sent_at: string | null
          original_key_id: string | null
          projet_id: string | null
          rate_limit_rpm: number | null
          renewal_pending: boolean | null
          renewal_requested_at: string | null
          renewed_at: string | null
          renewed_by: string | null
          requires_admin_approval: boolean | null
          scope: string | null
          statut: string | null
          total_requests: number | null
        }
        Insert: {
          active?: boolean
          agent_id?: string | null
          auto_renew?: boolean | null
          auto_renew_days?: number | null
          bloque_admin?: boolean | null
          bloque_par?: string | null
          cle: string
          client_id: string
          commentaire?: string | null
          created_at?: string
          crew_id?: string | null
          date_blocage?: string | null
          date_expiration: string
          date_generation?: string
          id?: string
          last_used_at?: string | null
          motif_blocage?: string | null
          notification_sent_at?: string | null
          original_key_id?: string | null
          projet_id?: string | null
          rate_limit_rpm?: number | null
          renewal_pending?: boolean | null
          renewal_requested_at?: string | null
          renewed_at?: string | null
          renewed_by?: string | null
          requires_admin_approval?: boolean | null
          scope?: string | null
          statut?: string | null
          total_requests?: number | null
        }
        Update: {
          active?: boolean
          agent_id?: string | null
          auto_renew?: boolean | null
          auto_renew_days?: number | null
          bloque_admin?: boolean | null
          bloque_par?: string | null
          cle?: string
          client_id?: string
          commentaire?: string | null
          created_at?: string
          crew_id?: string | null
          date_blocage?: string | null
          date_expiration?: string
          date_generation?: string
          id?: string
          last_used_at?: string | null
          motif_blocage?: string | null
          notification_sent_at?: string | null
          original_key_id?: string | null
          projet_id?: string | null
          rate_limit_rpm?: number | null
          renewal_pending?: boolean | null
          renewal_requested_at?: string | null
          renewed_at?: string | null
          renewed_by?: string | null
          requires_admin_approval?: boolean | null
          scope?: string | null
          statut?: string | null
          total_requests?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "cles_api_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_ia"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cles_api_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cles_api_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cles_api_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "cles_api_original_key_id_fkey"
            columns: ["original_key_id"]
            isOneToOne: false
            referencedRelation: "cles_api"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cles_api_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projets"
            referencedColumns: ["id"]
          },
        ]
      }
      client_integrations: {
        Row: {
          actif: boolean | null
          client_id: string
          config_chiffree: string
          config_publique: Json | null
          created_at: string
          derniere_erreur: string | null
          derniere_verification: string | null
          id: string
          metadata: Json | null
          nom_personnalise: string | null
          statut: string
          template_id: string
          updated_at: string
          webhook_secret: string | null
          webhook_url: string | null
        }
        Insert: {
          actif?: boolean | null
          client_id: string
          config_chiffree: string
          config_publique?: Json | null
          created_at?: string
          derniere_erreur?: string | null
          derniere_verification?: string | null
          id?: string
          metadata?: Json | null
          nom_personnalise?: string | null
          statut?: string
          template_id: string
          updated_at?: string
          webhook_secret?: string | null
          webhook_url?: string | null
        }
        Update: {
          actif?: boolean | null
          client_id?: string
          config_chiffree?: string
          config_publique?: Json | null
          created_at?: string
          derniere_erreur?: string | null
          derniere_verification?: string | null
          id?: string
          metadata?: Json | null
          nom_personnalise?: string | null
          statut?: string
          template_id?: string
          updated_at?: string
          webhook_secret?: string | null
          webhook_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_integrations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_integrations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_integrations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_integrations_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "integration_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      client_tool_permissions: {
        Row: {
          allowed: boolean
          client_id: string
          config_override: Json | null
          created_at: string
          id: string
          rate_limit_per_day: number | null
          rate_limit_per_hour: number | null
          tool_code: string
          updated_at: string
        }
        Insert: {
          allowed?: boolean
          client_id: string
          config_override?: Json | null
          created_at?: string
          id?: string
          rate_limit_per_day?: number | null
          rate_limit_per_hour?: number | null
          tool_code: string
          updated_at?: string
        }
        Update: {
          allowed?: boolean
          client_id?: string
          config_override?: Json | null
          created_at?: string
          id?: string
          rate_limit_per_day?: number | null
          rate_limit_per_hour?: number | null
          tool_code?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_tool_permissions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_tool_permissions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_tool_permissions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
        ]
      }
      client_tool_secrets: {
        Row: {
          client_id: string
          created_at: string
          created_by: string | null
          encrypted_value: string
          id: string
          secret_name: string
          tool_id: string
          updated_at: string
        }
        Insert: {
          client_id: string
          created_at?: string
          created_by?: string | null
          encrypted_value: string
          id?: string
          secret_name: string
          tool_id: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string | null
          encrypted_value?: string
          id?: string
          secret_name?: string
          tool_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_tool_secrets_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_tool_secrets_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_tool_secrets_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_tool_secrets_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "client_tools"
            referencedColumns: ["id"]
          },
        ]
      }
      client_tools: {
        Row: {
          actif: boolean | null
          categorie: Database["public"]["Enums"]["tool_category"]
          client_id: string
          config_public: Json | null
          created_at: string
          description: string | null
          endpoint_url: string | null
          id: string
          is_configured: boolean | null
          nom: string
          template_id: string | null
          updated_at: string
        }
        Insert: {
          actif?: boolean | null
          categorie: Database["public"]["Enums"]["tool_category"]
          client_id: string
          config_public?: Json | null
          created_at?: string
          description?: string | null
          endpoint_url?: string | null
          id?: string
          is_configured?: boolean | null
          nom: string
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          actif?: boolean | null
          categorie?: Database["public"]["Enums"]["tool_category"]
          client_id?: string
          config_public?: Json | null
          created_at?: string
          description?: string | null
          endpoint_url?: string | null
          id?: string
          is_configured?: boolean | null
          nom?: string
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_tools_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_tools_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_tools_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_tools_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "tool_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      client_web_snapshots: {
        Row: {
          branding: Json | null
          client_id: string | null
          content_html: string | null
          content_markdown: string | null
          crawl_depth: number | null
          created_at: string | null
          expires_at: string | null
          id: string
          links: Json | null
          metadata: Json | null
          pages_count: number | null
          screenshot_url: string | null
          snapshot_type: string
          tech_stack: Json | null
          updated_at: string | null
          url: string
        }
        Insert: {
          branding?: Json | null
          client_id?: string | null
          content_html?: string | null
          content_markdown?: string | null
          crawl_depth?: number | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          links?: Json | null
          metadata?: Json | null
          pages_count?: number | null
          screenshot_url?: string | null
          snapshot_type?: string
          tech_stack?: Json | null
          updated_at?: string | null
          url: string
        }
        Update: {
          branding?: Json | null
          client_id?: string | null
          content_html?: string | null
          content_markdown?: string | null
          crawl_depth?: number | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          links?: Json | null
          metadata?: Json | null
          pages_count?: number | null
          screenshot_url?: string | null
          snapshot_type?: string
          tech_stack?: Json | null
          updated_at?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_web_snapshots_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_web_snapshots_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_web_snapshots_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
        ]
      }
      clients: {
        Row: {
          adresse: string | null
          apporteur_id: string | null
          code_postal: string | null
          created_at: string
          crewai_cert_ca: string | null
          crewai_cert_client: string | null
          crewai_endpoint: string | null
          crewai_key_client_secret: string | null
          email_contact: string
          id: string
          nom_entreprise: string
          ollama_model: string | null
          secteur_activite: string | null
          session_timeout_minutes: number
          siret: string | null
          telephone_contact: string | null
          updated_at: string
          ville: string | null
        }
        Insert: {
          adresse?: string | null
          apporteur_id?: string | null
          code_postal?: string | null
          created_at?: string
          crewai_cert_ca?: string | null
          crewai_cert_client?: string | null
          crewai_endpoint?: string | null
          crewai_key_client_secret?: string | null
          email_contact: string
          id?: string
          nom_entreprise: string
          ollama_model?: string | null
          secteur_activite?: string | null
          session_timeout_minutes?: number
          siret?: string | null
          telephone_contact?: string | null
          updated_at?: string
          ville?: string | null
        }
        Update: {
          adresse?: string | null
          apporteur_id?: string | null
          code_postal?: string | null
          created_at?: string
          crewai_cert_ca?: string | null
          crewai_cert_client?: string | null
          crewai_endpoint?: string | null
          crewai_key_client_secret?: string | null
          email_contact?: string
          id?: string
          nom_entreprise?: string
          ollama_model?: string | null
          secteur_activite?: string | null
          session_timeout_minutes?: number
          siret?: string | null
          telephone_contact?: string | null
          updated_at?: string
          ville?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clients_apporteur_id_fkey"
            columns: ["apporteur_id"]
            isOneToOne: false
            referencedRelation: "partenaires"
            referencedColumns: ["id"]
          },
        ]
      }
      commissions: {
        Row: {
          client_id: string
          created_at: string
          date_calcul: string
          date_reglement: string | null
          document_id: string | null
          id: string
          montant_base: number
          montant_commission: number
          notes: string | null
          partenaire_id: string
          reference_paiement: string | null
          statut: Database["public"]["Enums"]["commission_status"]
          taux_applique: number
          updated_at: string
        }
        Insert: {
          client_id: string
          created_at?: string
          date_calcul?: string
          date_reglement?: string | null
          document_id?: string | null
          id?: string
          montant_base: number
          montant_commission: number
          notes?: string | null
          partenaire_id: string
          reference_paiement?: string | null
          statut?: Database["public"]["Enums"]["commission_status"]
          taux_applique: number
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          date_calcul?: string
          date_reglement?: string | null
          document_id?: string | null
          id?: string
          montant_base?: number
          montant_commission?: number
          notes?: string | null
          partenaire_id?: string
          reference_paiement?: string | null
          statut?: Database["public"]["Enums"]["commission_status"]
          taux_applique?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "commissions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "commissions_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_partenaire_id_fkey"
            columns: ["partenaire_id"]
            isOneToOne: false
            referencedRelation: "partenaires"
            referencedColumns: ["id"]
          },
        ]
      }
      company_settings: {
        Row: {
          adresse: string | null
          ai_provider: string | null
          blackllava_model: string | null
          capital_social: number | null
          code_ape: string | null
          code_postal: string | null
          comfyui_enabled: boolean | null
          comfyui_endpoint: string | null
          comfyui_workflow_default: string | null
          created_at: string
          delai_paiement_jours: number | null
          email: string | null
          escompte_paiement_anticipe: boolean | null
          forme_juridique: string | null
          id: string
          mention_escompte: string | null
          mention_mediateur: string | null
          mention_penalites: string | null
          multimodal_enabled: boolean | null
          numero_tva: string | null
          ollama_central_enabled: boolean | null
          ollama_central_endpoint: string | null
          ollama_central_model: string | null
          ollama_vision_model: string | null
          orchestrator_enabled: boolean | null
          orchestrator_endpoint: string | null
          pays: string | null
          raison_sociale: string
          rcs_ville: string | null
          siren: string | null
          siret: string | null
          site_web: string | null
          taux_escompte: number | null
          taux_penalites_retard: number | null
          telephone: string | null
          updated_at: string
          ville: string | null
        }
        Insert: {
          adresse?: string | null
          ai_provider?: string | null
          blackllava_model?: string | null
          capital_social?: number | null
          code_ape?: string | null
          code_postal?: string | null
          comfyui_enabled?: boolean | null
          comfyui_endpoint?: string | null
          comfyui_workflow_default?: string | null
          created_at?: string
          delai_paiement_jours?: number | null
          email?: string | null
          escompte_paiement_anticipe?: boolean | null
          forme_juridique?: string | null
          id?: string
          mention_escompte?: string | null
          mention_mediateur?: string | null
          mention_penalites?: string | null
          multimodal_enabled?: boolean | null
          numero_tva?: string | null
          ollama_central_enabled?: boolean | null
          ollama_central_endpoint?: string | null
          ollama_central_model?: string | null
          ollama_vision_model?: string | null
          orchestrator_enabled?: boolean | null
          orchestrator_endpoint?: string | null
          pays?: string | null
          raison_sociale?: string
          rcs_ville?: string | null
          siren?: string | null
          siret?: string | null
          site_web?: string | null
          taux_escompte?: number | null
          taux_penalites_retard?: number | null
          telephone?: string | null
          updated_at?: string
          ville?: string | null
        }
        Update: {
          adresse?: string | null
          ai_provider?: string | null
          blackllava_model?: string | null
          capital_social?: number | null
          code_ape?: string | null
          code_postal?: string | null
          comfyui_enabled?: boolean | null
          comfyui_endpoint?: string | null
          comfyui_workflow_default?: string | null
          created_at?: string
          delai_paiement_jours?: number | null
          email?: string | null
          escompte_paiement_anticipe?: boolean | null
          forme_juridique?: string | null
          id?: string
          mention_escompte?: string | null
          mention_mediateur?: string | null
          mention_penalites?: string | null
          multimodal_enabled?: boolean | null
          numero_tva?: string | null
          ollama_central_enabled?: boolean | null
          ollama_central_endpoint?: string | null
          ollama_central_model?: string | null
          ollama_vision_model?: string | null
          orchestrator_enabled?: boolean | null
          orchestrator_endpoint?: string | null
          pays?: string | null
          raison_sociale?: string
          rcs_ville?: string | null
          siren?: string | null
          siret?: string | null
          site_web?: string | null
          taux_escompte?: number | null
          taux_penalites_retard?: number | null
          telephone?: string | null
          updated_at?: string
          ville?: string | null
        }
        Relationships: []
      }
      conversation_attachments: {
        Row: {
          agent_id: string | null
          analysis_result: Json | null
          client_id: string | null
          conversation_id: string | null
          created_at: string | null
          crew_id: string | null
          extracted_text: string | null
          file_name: string
          file_size: number
          file_type: string
          id: string
          metadata: Json | null
          mime_type: string | null
          storage_path: string
          updated_at: string | null
        }
        Insert: {
          agent_id?: string | null
          analysis_result?: Json | null
          client_id?: string | null
          conversation_id?: string | null
          created_at?: string | null
          crew_id?: string | null
          extracted_text?: string | null
          file_name: string
          file_size: number
          file_type: string
          id?: string
          metadata?: Json | null
          mime_type?: string | null
          storage_path: string
          updated_at?: string | null
        }
        Update: {
          agent_id?: string | null
          analysis_result?: Json | null
          client_id?: string | null
          conversation_id?: string | null
          created_at?: string | null
          crew_id?: string | null
          extracted_text?: string | null
          file_name?: string
          file_size?: number
          file_type?: string
          id?: string
          metadata?: Json | null
          mime_type?: string | null
          storage_path?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversation_attachments_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_attachments_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_attachments_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_attachments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_attachments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_attachments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "conversation_attachments_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "agent_operations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_attachments_crew_id_fkey"
            columns: ["crew_id"]
            isOneToOne: false
            referencedRelation: "crews"
            referencedColumns: ["id"]
          },
        ]
      }
      copilot_conversations: {
        Row: {
          client_id: string | null
          created_at: string | null
          created_by: string | null
          external_id: string | null
          id: string
          is_active: boolean | null
          metadata: Json | null
          source: string
          title: string | null
          updated_at: string | null
        }
        Insert: {
          client_id?: string | null
          created_at?: string | null
          created_by?: string | null
          external_id?: string | null
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          source?: string
          title?: string | null
          updated_at?: string | null
        }
        Update: {
          client_id?: string | null
          created_at?: string | null
          created_by?: string | null
          external_id?: string | null
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          source?: string
          title?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "copilot_conversations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "copilot_conversations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "copilot_conversations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
        ]
      }
      copilot_messages: {
        Row: {
          attachments: Json | null
          content: string
          conversation_id: string
          created_at: string | null
          id: string
          metadata: Json | null
          role: string
          tokens_used: number | null
          tool_args: Json | null
          tool_name: string | null
          tool_result: Json | null
        }
        Insert: {
          attachments?: Json | null
          content: string
          conversation_id: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          role: string
          tokens_used?: number | null
          tool_args?: Json | null
          tool_name?: string | null
          tool_result?: Json | null
        }
        Update: {
          attachments?: Json | null
          content?: string
          conversation_id?: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          role?: string
          tokens_used?: number | null
          tool_args?: Json | null
          tool_name?: string | null
          tool_result?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "copilot_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "copilot_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      crew_agents: {
        Row: {
          agent_id: string
          created_at: string | null
          crew_id: string
          id: string
          ordre: number | null
        }
        Insert: {
          agent_id: string
          created_at?: string | null
          crew_id: string
          id?: string
          ordre?: number | null
        }
        Update: {
          agent_id?: string
          created_at?: string | null
          crew_id?: string
          id?: string
          ordre?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "crew_agents_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_ia"
            referencedColumns: ["id"]
          },
        ]
      }
      crew_deployment_members: {
        Row: {
          agent_deployment_id: string
          created_at: string | null
          crew_deployment_id: string
          est_coordinateur: boolean | null
          id: string
          ordre: number | null
          role_dans_equipe: string | null
        }
        Insert: {
          agent_deployment_id: string
          created_at?: string | null
          crew_deployment_id: string
          est_coordinateur?: boolean | null
          id?: string
          ordre?: number | null
          role_dans_equipe?: string | null
        }
        Update: {
          agent_deployment_id?: string
          created_at?: string | null
          crew_deployment_id?: string
          est_coordinateur?: boolean | null
          id?: string
          ordre?: number | null
          role_dans_equipe?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crew_deployment_members_agent_deployment_id_fkey"
            columns: ["agent_deployment_id"]
            isOneToOne: false
            referencedRelation: "agent_deployments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crew_deployment_members_crew_deployment_id_fkey"
            columns: ["crew_deployment_id"]
            isOneToOne: false
            referencedRelation: "crew_deployments"
            referencedColumns: ["id"]
          },
        ]
      }
      crew_deployments: {
        Row: {
          actif: boolean | null
          client_id: string | null
          config: Json | null
          created_at: string | null
          deployed_at: string | null
          description: string | null
          discovered_context: Json | null
          id: string
          is_verbose: boolean | null
          killswitch_activated: boolean | null
          killswitch_activated_at: string | null
          killswitch_reason: string | null
          last_sync_at: string | null
          nom: string
          objectif: string | null
          ollama_endpoint: string | null
          ollama_model: string | null
          process: string | null
          projet_id: string | null
          source_crew_id: string | null
          source_version: string | null
          status: string | null
          sync_error: string | null
          sync_status: string | null
          technical_config: Json | null
          updated_at: string | null
          use_memory: boolean | null
        }
        Insert: {
          actif?: boolean | null
          client_id?: string | null
          config?: Json | null
          created_at?: string | null
          deployed_at?: string | null
          description?: string | null
          discovered_context?: Json | null
          id?: string
          is_verbose?: boolean | null
          killswitch_activated?: boolean | null
          killswitch_activated_at?: string | null
          killswitch_reason?: string | null
          last_sync_at?: string | null
          nom: string
          objectif?: string | null
          ollama_endpoint?: string | null
          ollama_model?: string | null
          process?: string | null
          projet_id?: string | null
          source_crew_id?: string | null
          source_version?: string | null
          status?: string | null
          sync_error?: string | null
          sync_status?: string | null
          technical_config?: Json | null
          updated_at?: string | null
          use_memory?: boolean | null
        }
        Update: {
          actif?: boolean | null
          client_id?: string | null
          config?: Json | null
          created_at?: string | null
          deployed_at?: string | null
          description?: string | null
          discovered_context?: Json | null
          id?: string
          is_verbose?: boolean | null
          killswitch_activated?: boolean | null
          killswitch_activated_at?: string | null
          killswitch_reason?: string | null
          last_sync_at?: string | null
          nom?: string
          objectif?: string | null
          ollama_endpoint?: string | null
          ollama_model?: string | null
          process?: string | null
          projet_id?: string | null
          source_crew_id?: string | null
          source_version?: string | null
          status?: string | null
          sync_error?: string | null
          sync_status?: string | null
          technical_config?: Json | null
          updated_at?: string | null
          use_memory?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "crew_deployments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crew_deployments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crew_deployments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "crew_deployments_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crew_deployments_source_crew_id_fkey"
            columns: ["source_crew_id"]
            isOneToOne: false
            referencedRelation: "crews"
            referencedColumns: ["id"]
          },
        ]
      }
      crew_members: {
        Row: {
          agent_id: string
          created_at: string | null
          crew_id: string
          est_coordinateur: boolean | null
          id: string
          ordre: number | null
          role_dans_equipe: string | null
        }
        Insert: {
          agent_id: string
          created_at?: string | null
          crew_id: string
          est_coordinateur?: boolean | null
          id?: string
          ordre?: number | null
          role_dans_equipe?: string | null
        }
        Update: {
          agent_id?: string
          created_at?: string | null
          crew_id?: string
          est_coordinateur?: boolean | null
          id?: string
          ordre?: number | null
          role_dans_equipe?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crew_members_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crew_members_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crew_members_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crew_members_crew_id_fkey"
            columns: ["crew_id"]
            isOneToOne: false
            referencedRelation: "crews"
            referencedColumns: ["id"]
          },
        ]
      }
      crews: {
        Row: {
          actif: boolean | null
          client_id: string | null
          config: Json | null
          created_at: string
          description: string | null
          id: string
          is_verbose: boolean | null
          nom: string
          nom_crew: string | null
          objectif: string | null
          ollama_endpoint: string | null
          ollama_model: string | null
          process: string | null
          updated_at: string
          usage_type: string
          use_memory: boolean | null
        }
        Insert: {
          actif?: boolean | null
          client_id?: string | null
          config?: Json | null
          created_at?: string
          description?: string | null
          id?: string
          is_verbose?: boolean | null
          nom: string
          nom_crew?: string | null
          objectif?: string | null
          ollama_endpoint?: string | null
          ollama_model?: string | null
          process?: string | null
          updated_at?: string
          usage_type?: string
          use_memory?: boolean | null
        }
        Update: {
          actif?: boolean | null
          client_id?: string | null
          config?: Json | null
          created_at?: string
          description?: string | null
          id?: string
          is_verbose?: boolean | null
          nom?: string
          nom_crew?: string | null
          objectif?: string | null
          ollama_endpoint?: string | null
          ollama_model?: string | null
          process?: string | null
          updated_at?: string
          usage_type?: string
          use_memory?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "crews_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crews_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crews_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
        ]
      }
      demandes_inscription: {
        Row: {
          besoins_principaux: string | null
          created_at: string
          date_demande: string
          email_contact: string
          id: string
          nom_contact: string
          nom_entreprise: string
          notes_internes: string | null
          origine_demande: string | null
          secteur_activite: string | null
          siret: string | null
          statut: Database["public"]["Enums"]["demande_statut"]
          taille_entreprise:
            | Database["public"]["Enums"]["taille_entreprise"]
            | null
          telephone_contact: string | null
          updated_at: string
        }
        Insert: {
          besoins_principaux?: string | null
          created_at?: string
          date_demande?: string
          email_contact: string
          id?: string
          nom_contact: string
          nom_entreprise: string
          notes_internes?: string | null
          origine_demande?: string | null
          secteur_activite?: string | null
          siret?: string | null
          statut?: Database["public"]["Enums"]["demande_statut"]
          taille_entreprise?:
            | Database["public"]["Enums"]["taille_entreprise"]
            | null
          telephone_contact?: string | null
          updated_at?: string
        }
        Update: {
          besoins_principaux?: string | null
          created_at?: string
          date_demande?: string
          email_contact?: string
          id?: string
          nom_contact?: string
          nom_entreprise?: string
          notes_internes?: string | null
          origine_demande?: string | null
          secteur_activite?: string | null
          siret?: string | null
          statut?: Database["public"]["Enums"]["demande_statut"]
          taille_entreprise?:
            | Database["public"]["Enums"]["taille_entreprise"]
            | null
          telephone_contact?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      demandes_paiement_partenaire: {
        Row: {
          client_id: string | null
          commission_id: string | null
          created_at: string
          date_demande: string
          date_traitement: string | null
          description: string | null
          facture_partenaire_id: string | null
          id: string
          montant: number
          notes_admin: string | null
          partenaire_id: string
          projet_id: string | null
          statut: string
          traite_par: string | null
          updated_at: string
        }
        Insert: {
          client_id?: string | null
          commission_id?: string | null
          created_at?: string
          date_demande?: string
          date_traitement?: string | null
          description?: string | null
          facture_partenaire_id?: string | null
          id?: string
          montant: number
          notes_admin?: string | null
          partenaire_id: string
          projet_id?: string | null
          statut?: string
          traite_par?: string | null
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          commission_id?: string | null
          created_at?: string
          date_demande?: string
          date_traitement?: string | null
          description?: string | null
          facture_partenaire_id?: string | null
          id?: string
          montant?: number
          notes_admin?: string | null
          partenaire_id?: string
          projet_id?: string | null
          statut?: string
          traite_par?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "demandes_paiement_partenaire_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demandes_paiement_partenaire_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demandes_paiement_partenaire_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "demandes_paiement_partenaire_commission_id_fkey"
            columns: ["commission_id"]
            isOneToOne: false
            referencedRelation: "commissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demandes_paiement_partenaire_facture_id_fkey"
            columns: ["facture_partenaire_id"]
            isOneToOne: false
            referencedRelation: "factures_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demandes_paiement_partenaire_partenaire_id_fkey"
            columns: ["partenaire_id"]
            isOneToOne: false
            referencedRelation: "partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demandes_paiement_partenaire_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projets"
            referencedColumns: ["id"]
          },
        ]
      }
      demandes_signature: {
        Row: {
          certificat_signature_url: string | null
          client_id: string
          commentaire_refus: string | null
          consentement_explicite: boolean | null
          created_at: string
          date_consentement: string | null
          date_demande: string
          date_expiration: string | null
          date_signature: string | null
          demandeur_email: string
          document_hash: string | null
          document_id: string
          id: string
          ip_signature: string | null
          signataire_email: string
          signataire_nom: string
          signataire_telephone: string | null
          signature_data: string | null
          sms_code: string | null
          sms_code_expires_at: string | null
          sms_verified: boolean | null
          statut: string
          token: string
          updated_at: string
          user_agent: string | null
        }
        Insert: {
          certificat_signature_url?: string | null
          client_id: string
          commentaire_refus?: string | null
          consentement_explicite?: boolean | null
          created_at?: string
          date_consentement?: string | null
          date_demande?: string
          date_expiration?: string | null
          date_signature?: string | null
          demandeur_email: string
          document_hash?: string | null
          document_id: string
          id?: string
          ip_signature?: string | null
          signataire_email: string
          signataire_nom: string
          signataire_telephone?: string | null
          signature_data?: string | null
          sms_code?: string | null
          sms_code_expires_at?: string | null
          sms_verified?: boolean | null
          statut?: string
          token?: string
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          certificat_signature_url?: string | null
          client_id?: string
          commentaire_refus?: string | null
          consentement_explicite?: boolean | null
          created_at?: string
          date_consentement?: string | null
          date_demande?: string
          date_expiration?: string | null
          date_signature?: string | null
          demandeur_email?: string
          document_hash?: string | null
          document_id?: string
          id?: string
          ip_signature?: string | null
          signataire_email?: string
          signataire_nom?: string
          signataire_telephone?: string | null
          signature_data?: string | null
          sms_code?: string | null
          sms_code_expires_at?: string | null
          sms_verified?: boolean | null
          statut?: string
          token?: string
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "demandes_signature_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demandes_signature_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demandes_signature_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "demandes_signature_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      deployment_sub_agents: {
        Row: {
          created_at: string | null
          custom_instructions: string | null
          deployment_id: string
          id: string
          is_active: boolean | null
          priority: number | null
          sub_agent_id: string
        }
        Insert: {
          created_at?: string | null
          custom_instructions?: string | null
          deployment_id: string
          id?: string
          is_active?: boolean | null
          priority?: number | null
          sub_agent_id: string
        }
        Update: {
          created_at?: string | null
          custom_instructions?: string | null
          deployment_id?: string
          id?: string
          is_active?: boolean | null
          priority?: number | null
          sub_agent_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "deployment_sub_agents_deployment_id_fkey"
            columns: ["deployment_id"]
            isOneToOne: false
            referencedRelation: "agent_deployments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deployment_sub_agents_sub_agent_id_fkey"
            columns: ["sub_agent_id"]
            isOneToOne: false
            referencedRelation: "sub_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          categorie: string | null
          client_id: string
          conditions_paiement: string | null
          contenu_rempli: string | null
          created_at: string
          cree_par: string | null
          date_echeance: string | null
          document_parent_id: string | null
          fichier_joint: string | null
          id: string
          modele_id: string | null
          montant_acompte: number | null
          montant_ht: number | null
          montant_remise: number | null
          montant_ttc: number | null
          montant_tva: number | null
          notes: string | null
          numero_document: string | null
          pourcentage_acompte: number | null
          projet_id: string | null
          remise_type: string | null
          remise_valeur: number | null
          statut: Database["public"]["Enums"]["document_statut"]
          taux_tva: number | null
          titre_affiche: string
          type_document: string | null
          updated_at: string
          validite_jours: number | null
          visible_client: boolean
        }
        Insert: {
          categorie?: string | null
          client_id: string
          conditions_paiement?: string | null
          contenu_rempli?: string | null
          created_at?: string
          cree_par?: string | null
          date_echeance?: string | null
          document_parent_id?: string | null
          fichier_joint?: string | null
          id?: string
          modele_id?: string | null
          montant_acompte?: number | null
          montant_ht?: number | null
          montant_remise?: number | null
          montant_ttc?: number | null
          montant_tva?: number | null
          notes?: string | null
          numero_document?: string | null
          pourcentage_acompte?: number | null
          projet_id?: string | null
          remise_type?: string | null
          remise_valeur?: number | null
          statut?: Database["public"]["Enums"]["document_statut"]
          taux_tva?: number | null
          titre_affiche: string
          type_document?: string | null
          updated_at?: string
          validite_jours?: number | null
          visible_client?: boolean
        }
        Update: {
          categorie?: string | null
          client_id?: string
          conditions_paiement?: string | null
          contenu_rempli?: string | null
          created_at?: string
          cree_par?: string | null
          date_echeance?: string | null
          document_parent_id?: string | null
          fichier_joint?: string | null
          id?: string
          modele_id?: string | null
          montant_acompte?: number | null
          montant_ht?: number | null
          montant_remise?: number | null
          montant_ttc?: number | null
          montant_tva?: number | null
          notes?: string | null
          numero_document?: string | null
          pourcentage_acompte?: number | null
          projet_id?: string | null
          remise_type?: string | null
          remise_valeur?: number | null
          statut?: Database["public"]["Enums"]["document_statut"]
          taux_tva?: number | null
          titre_affiche?: string
          type_document?: string | null
          updated_at?: string
          validite_jours?: number | null
          visible_client?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "documents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "documents_document_parent_id_fkey"
            columns: ["document_parent_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_modele_id_fkey"
            columns: ["modele_id"]
            isOneToOne: false
            referencedRelation: "modeles_document"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projets"
            referencedColumns: ["id"]
          },
        ]
      }
      documents_client: {
        Row: {
          client_id: string
          commentaire_admin: string | null
          commentaire_client: string | null
          created_at: string
          date_upload: string
          fichier: string | null
          id: string
          projet_id: string | null
          type_document_id: string | null
          updated_at: string
          valide_admin: boolean
        }
        Insert: {
          client_id: string
          commentaire_admin?: string | null
          commentaire_client?: string | null
          created_at?: string
          date_upload?: string
          fichier?: string | null
          id?: string
          projet_id?: string | null
          type_document_id?: string | null
          updated_at?: string
          valide_admin?: boolean
        }
        Update: {
          client_id?: string
          commentaire_admin?: string | null
          commentaire_client?: string | null
          created_at?: string
          date_upload?: string
          fichier?: string | null
          id?: string
          projet_id?: string | null
          type_document_id?: string | null
          updated_at?: string
          valide_admin?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "documents_client_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_client_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_client_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "documents_client_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_client_type_document_id_fkey"
            columns: ["type_document_id"]
            isOneToOne: false
            referencedRelation: "types_document_client"
            referencedColumns: ["id"]
          },
        ]
      }
      email_notification_queue: {
        Row: {
          created_at: string
          details: Json | null
          id: string
          processed: boolean
          recipient_email: string
          recipient_name: string
          type: string
        }
        Insert: {
          created_at?: string
          details?: Json | null
          id?: string
          processed?: boolean
          recipient_email: string
          recipient_name: string
          type: string
        }
        Update: {
          created_at?: string
          details?: Json | null
          id?: string
          processed?: boolean
          recipient_email?: string
          recipient_name?: string
          type?: string
        }
        Relationships: []
      }
      entity_audit_logs: {
        Row: {
          action: string
          changed_fields: Json | null
          created_at: string
          entity_id: string
          entity_type: string
          full_snapshot: Json | null
          id: string
          new_values: Json | null
          notes: string | null
          performed_by: string | null
          previous_values: Json | null
        }
        Insert: {
          action: string
          changed_fields?: Json | null
          created_at?: string
          entity_id: string
          entity_type: string
          full_snapshot?: Json | null
          id?: string
          new_values?: Json | null
          notes?: string | null
          performed_by?: string | null
          previous_values?: Json | null
        }
        Update: {
          action?: string
          changed_fields?: Json | null
          created_at?: string
          entity_id?: string
          entity_type?: string
          full_snapshot?: Json | null
          id?: string
          new_values?: Json | null
          notes?: string | null
          performed_by?: string | null
          previous_values?: Json | null
        }
        Relationships: []
      }
      equipes_client: {
        Row: {
          client_id: string
          created_at: string
          id: string
          nom_equipe: string
        }
        Insert: {
          client_id: string
          created_at?: string
          id?: string
          nom_equipe: string
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          nom_equipe?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipes_client_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipes_client_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipes_client_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
        ]
      }
      etapes_accompagnement: {
        Row: {
          code: string
          created_at: string
          description: string | null
          id: string
          libelle: string
          ordre: number
        }
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          id?: string
          libelle: string
          ordre: number
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          id?: string
          libelle?: string
          ordre?: number
        }
        Relationships: []
      }
      etapes_client: {
        Row: {
          active: boolean
          client_id: string
          created_at: string
          etape_id: string
          id: string
        }
        Insert: {
          active?: boolean
          client_id: string
          created_at?: string
          etape_id: string
          id?: string
        }
        Update: {
          active?: boolean
          client_id?: string
          created_at?: string
          etape_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "etapes_client_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "etapes_client_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "etapes_client_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "etapes_client_etape_id_fkey"
            columns: ["etape_id"]
            isOneToOne: false
            referencedRelation: "etapes_accompagnement"
            referencedColumns: ["id"]
          },
        ]
      }
      etapes_onboarding: {
        Row: {
          code: string
          created_at: string
          id: string
          libelle: string
          ordre: number
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          libelle: string
          ordre: number
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          libelle?: string
          ordre?: number
        }
        Relationships: []
      }
      etats_onboarding: {
        Row: {
          date_mise_a_jour: string
          etape_onboarding_id: string
          id: string
          statut: Database["public"]["Enums"]["etape_statut"]
          utilisateur_id: string
        }
        Insert: {
          date_mise_a_jour?: string
          etape_onboarding_id: string
          id?: string
          statut?: Database["public"]["Enums"]["etape_statut"]
          utilisateur_id: string
        }
        Update: {
          date_mise_a_jour?: string
          etape_onboarding_id?: string
          id?: string
          statut?: Database["public"]["Enums"]["etape_statut"]
          utilisateur_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "etats_onboarding_etape_onboarding_id_fkey"
            columns: ["etape_onboarding_id"]
            isOneToOne: false
            referencedRelation: "etapes_onboarding"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "etats_onboarding_utilisateur_id_fkey"
            columns: ["utilisateur_id"]
            isOneToOne: false
            referencedRelation: "utilisateurs_client"
            referencedColumns: ["id"]
          },
        ]
      }
      executions: {
        Row: {
          completed_at: string | null
          created_at: string
          crew_id: string
          error_message: string | null
          execution_time_ms: number | null
          human_input_required: boolean | null
          human_input_responded_at: string | null
          human_input_response: string | null
          id: string
          inputs: Json | null
          logs: Json | null
          outputs: Json | null
          started_at: string | null
          status: string
          tasks_completed: number | null
          tasks_total: number | null
          triggered_by: string | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          crew_id: string
          error_message?: string | null
          execution_time_ms?: number | null
          human_input_required?: boolean | null
          human_input_responded_at?: string | null
          human_input_response?: string | null
          id?: string
          inputs?: Json | null
          logs?: Json | null
          outputs?: Json | null
          started_at?: string | null
          status?: string
          tasks_completed?: number | null
          tasks_total?: number | null
          triggered_by?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          crew_id?: string
          error_message?: string | null
          execution_time_ms?: number | null
          human_input_required?: boolean | null
          human_input_responded_at?: string | null
          human_input_response?: string | null
          id?: string
          inputs?: Json | null
          logs?: Json | null
          outputs?: Json | null
          started_at?: string | null
          status?: string
          tasks_completed?: number | null
          tasks_total?: number | null
          triggered_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "executions_crew_id_fkey"
            columns: ["crew_id"]
            isOneToOne: false
            referencedRelation: "crews"
            referencedColumns: ["id"]
          },
        ]
      }
      executions_crewai: {
        Row: {
          client_id: string
          completed_at: string | null
          created_at: string | null
          crew_id: string
          duration_ms: number | null
          error_message: string | null
          id: string
          inputs: Json
          logs: Json | null
          outputs: Json | null
          started_at: string | null
          status: string | null
          utilisateur_id: string | null
        }
        Insert: {
          client_id: string
          completed_at?: string | null
          created_at?: string | null
          crew_id: string
          duration_ms?: number | null
          error_message?: string | null
          id?: string
          inputs?: Json
          logs?: Json | null
          outputs?: Json | null
          started_at?: string | null
          status?: string | null
          utilisateur_id?: string | null
        }
        Update: {
          client_id?: string
          completed_at?: string | null
          created_at?: string | null
          crew_id?: string
          duration_ms?: number | null
          error_message?: string | null
          id?: string
          inputs?: Json
          logs?: Json | null
          outputs?: Json | null
          started_at?: string | null
          status?: string | null
          utilisateur_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "executions_crewai_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "executions_crewai_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "executions_crewai_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "executions_crewai_utilisateur_id_fkey"
            columns: ["utilisateur_id"]
            isOneToOne: false
            referencedRelation: "utilisateurs_client"
            referencedColumns: ["id"]
          },
        ]
      }
      factures_partenaires: {
        Row: {
          created_at: string
          date_facture: string
          demande_paiement_id: string | null
          fichier: string
          id: string
          montant_ht: number
          montant_ttc: number
          notes: string | null
          numero_facture: string
          partenaire_id: string
          statut: string
          taux_tva: number | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          date_facture: string
          demande_paiement_id?: string | null
          fichier: string
          id?: string
          montant_ht: number
          montant_ttc: number
          notes?: string | null
          numero_facture: string
          partenaire_id: string
          statut?: string
          taux_tva?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          date_facture?: string
          demande_paiement_id?: string | null
          fichier?: string
          id?: string
          montant_ht?: number
          montant_ttc?: number
          notes?: string | null
          numero_facture?: string
          partenaire_id?: string
          statut?: string
          taux_tva?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "factures_partenaires_demande_paiement_id_fkey"
            columns: ["demande_paiement_id"]
            isOneToOne: false
            referencedRelation: "demandes_paiement_partenaire"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "factures_partenaires_partenaire_id_fkey"
            columns: ["partenaire_id"]
            isOneToOne: false
            referencedRelation: "partenaires"
            referencedColumns: ["id"]
          },
        ]
      }
      feedbacks_agent: {
        Row: {
          agent_id: string
          commentaire: string | null
          created_at: string
          date: string
          id: string
          type_feedback: Database["public"]["Enums"]["feedback_type"]
          utilisateur_id: string
        }
        Insert: {
          agent_id: string
          commentaire?: string | null
          created_at?: string
          date?: string
          id?: string
          type_feedback: Database["public"]["Enums"]["feedback_type"]
          utilisateur_id: string
        }
        Update: {
          agent_id?: string
          commentaire?: string | null
          created_at?: string
          date?: string
          id?: string
          type_feedback?: Database["public"]["Enums"]["feedback_type"]
          utilisateur_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedbacks_agent_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_ia"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedbacks_agent_utilisateur_id_fkey"
            columns: ["utilisateur_id"]
            isOneToOne: false
            referencedRelation: "utilisateurs_client"
            referencedColumns: ["id"]
          },
        ]
      }
      fournisseurs: {
        Row: {
          actif: boolean | null
          adresse: string | null
          created_at: string
          email: string | null
          id: string
          nom: string
          notes: string | null
          siret: string | null
          telephone: string | null
          type: string | null
          updated_at: string
        }
        Insert: {
          actif?: boolean | null
          adresse?: string | null
          created_at?: string
          email?: string | null
          id?: string
          nom: string
          notes?: string | null
          siret?: string | null
          telephone?: string | null
          type?: string | null
          updated_at?: string
        }
        Update: {
          actif?: boolean | null
          adresse?: string | null
          created_at?: string
          email?: string | null
          id?: string
          nom?: string
          notes?: string | null
          siret?: string | null
          telephone?: string | null
          type?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      generated_documents: {
        Row: {
          created_at: string
          created_by: string | null
          document_data: Json
          document_type: Database["public"]["Enums"]["document_type"]
          id: string
          recipient_company: string | null
          recipient_email: string
          recipient_name: string
          sent_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          document_data: Json
          document_type: Database["public"]["Enums"]["document_type"]
          id?: string
          recipient_company?: string | null
          recipient_email: string
          recipient_name: string
          sent_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          document_data?: Json
          document_type?: Database["public"]["Enums"]["document_type"]
          id?: string
          recipient_company?: string | null
          recipient_email?: string
          recipient_name?: string
          sent_at?: string
        }
        Relationships: []
      }
      generated_images: {
        Row: {
          agent_id: string | null
          client_id: string | null
          created_at: string | null
          crew_id: string | null
          generation_params: Json | null
          generation_time_ms: number | null
          height: number | null
          id: string
          image_url: string | null
          negative_prompt: string | null
          operation_id: string | null
          prompt: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision_count: number | null
          revision_notes: string | null
          seed: number | null
          status: string | null
          storage_path: string | null
          thumbnail_url: string | null
          updated_at: string | null
          width: number | null
          workflow_name: string | null
        }
        Insert: {
          agent_id?: string | null
          client_id?: string | null
          created_at?: string | null
          crew_id?: string | null
          generation_params?: Json | null
          generation_time_ms?: number | null
          height?: number | null
          id?: string
          image_url?: string | null
          negative_prompt?: string | null
          operation_id?: string | null
          prompt: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision_count?: number | null
          revision_notes?: string | null
          seed?: number | null
          status?: string | null
          storage_path?: string | null
          thumbnail_url?: string | null
          updated_at?: string | null
          width?: number | null
          workflow_name?: string | null
        }
        Update: {
          agent_id?: string | null
          client_id?: string | null
          created_at?: string | null
          crew_id?: string | null
          generation_params?: Json | null
          generation_time_ms?: number | null
          height?: number | null
          id?: string
          image_url?: string | null
          negative_prompt?: string | null
          operation_id?: string | null
          prompt?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision_count?: number | null
          revision_notes?: string | null
          seed?: number | null
          status?: string | null
          storage_path?: string | null
          thumbnail_url?: string | null
          updated_at?: string | null
          width?: number | null
          workflow_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "generated_images_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generated_images_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generated_images_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generated_images_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generated_images_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generated_images_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "generated_images_crew_id_fkey"
            columns: ["crew_id"]
            isOneToOne: false
            referencedRelation: "crews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generated_images_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: false
            referencedRelation: "agent_operations"
            referencedColumns: ["id"]
          },
        ]
      }
      gpu_models: {
        Row: {
          code: string
          created_at: string | null
          default_params: Json | null
          description: string | null
          endpoint_base: string | null
          id: string
          is_active: boolean | null
          max_concurrent: number | null
          modality: string
          model_name: string
          nom: string
          priority_weight: number | null
          provider: string
        }
        Insert: {
          code: string
          created_at?: string | null
          default_params?: Json | null
          description?: string | null
          endpoint_base?: string | null
          id?: string
          is_active?: boolean | null
          max_concurrent?: number | null
          modality: string
          model_name: string
          nom: string
          priority_weight?: number | null
          provider?: string
        }
        Update: {
          code?: string
          created_at?: string | null
          default_params?: Json | null
          description?: string | null
          endpoint_base?: string | null
          id?: string
          is_active?: boolean | null
          max_concurrent?: number | null
          modality?: string
          model_name?: string
          nom?: string
          priority_weight?: number | null
          provider?: string
        }
        Relationships: []
      }
      historique_blocages_api: {
        Row: {
          action: string
          cle_api_id: string
          client_id: string
          created_at: string | null
          effectue_par: string | null
          id: string
          motif: string | null
        }
        Insert: {
          action: string
          cle_api_id: string
          client_id: string
          created_at?: string | null
          effectue_par?: string | null
          id?: string
          motif?: string | null
        }
        Update: {
          action?: string
          cle_api_id?: string
          client_id?: string
          created_at?: string | null
          effectue_par?: string | null
          id?: string
          motif?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "historique_blocages_api_cle_api_id_fkey"
            columns: ["cle_api_id"]
            isOneToOne: false
            referencedRelation: "cles_api"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historique_blocages_api_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historique_blocages_api_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historique_blocages_api_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
        ]
      }
      historique_licences: {
        Row: {
          action: string
          created_at: string | null
          effectue_par: string | null
          id: string
          licence_id: string
          metadata: Json | null
          motif: string | null
        }
        Insert: {
          action: string
          created_at?: string | null
          effectue_par?: string | null
          id?: string
          licence_id: string
          metadata?: Json | null
          motif?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          effectue_par?: string | null
          id?: string
          licence_id?: string
          metadata?: Json | null
          motif?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "historique_licences_licence_id_fkey"
            columns: ["licence_id"]
            isOneToOne: false
            referencedRelation: "licences"
            referencedColumns: ["id"]
          },
        ]
      }
      historique_renouvellements_api: {
        Row: {
          ancienne_expiration: string
          approuve_par: string | null
          cle_api_id: string
          client_id: string
          created_at: string | null
          id: string
          notification_envoyee: boolean | null
          nouvelle_expiration: string
          type_renouvellement: string
        }
        Insert: {
          ancienne_expiration: string
          approuve_par?: string | null
          cle_api_id: string
          client_id: string
          created_at?: string | null
          id?: string
          notification_envoyee?: boolean | null
          nouvelle_expiration: string
          type_renouvellement: string
        }
        Update: {
          ancienne_expiration?: string
          approuve_par?: string | null
          cle_api_id?: string
          client_id?: string
          created_at?: string | null
          id?: string
          notification_envoyee?: boolean | null
          nouvelle_expiration?: string
          type_renouvellement?: string
        }
        Relationships: [
          {
            foreignKeyName: "historique_renouvellements_api_cle_api_id_fkey"
            columns: ["cle_api_id"]
            isOneToOne: false
            referencedRelation: "cles_api"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historique_renouvellements_api_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historique_renouvellements_api_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historique_renouvellements_api_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
        ]
      }
      impacts_ia: {
        Row: {
          commentaire: string | null
          created_at: string
          economie_estimee_euros: number | null
          heures_economisees: number | null
          id: string
          periode: string
          projet_id: string
          taches_automatisees: number | null
          taux_adoption_interne: number | null
          updated_at: string
        }
        Insert: {
          commentaire?: string | null
          created_at?: string
          economie_estimee_euros?: number | null
          heures_economisees?: number | null
          id?: string
          periode: string
          projet_id: string
          taches_automatisees?: number | null
          taux_adoption_interne?: number | null
          updated_at?: string
        }
        Update: {
          commentaire?: string | null
          created_at?: string
          economie_estimee_euros?: number | null
          heures_economisees?: number | null
          id?: string
          periode?: string
          projet_id?: string
          taches_automatisees?: number | null
          taux_adoption_interne?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "impacts_ia_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projets"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_categories: {
        Row: {
          code: string
          couleur: string | null
          created_at: string
          description: string | null
          icone: string | null
          id: string
          nom: string
          ordre: number | null
        }
        Insert: {
          code: string
          couleur?: string | null
          created_at?: string
          description?: string | null
          icone?: string | null
          id?: string
          nom: string
          ordre?: number | null
        }
        Update: {
          code?: string
          couleur?: string | null
          created_at?: string
          description?: string | null
          icone?: string | null
          id?: string
          nom?: string
          ordre?: number | null
        }
        Relationships: []
      }
      integration_logs: {
        Row: {
          action: string
          created_at: string
          duration_ms: number | null
          endpoint: string | null
          erreur: string | null
          id: string
          integration_id: string
          methode: string | null
          mission_execution_id: string | null
          request_data: Json | null
          response_data: Json | null
          response_status: number | null
        }
        Insert: {
          action: string
          created_at?: string
          duration_ms?: number | null
          endpoint?: string | null
          erreur?: string | null
          id?: string
          integration_id: string
          methode?: string | null
          mission_execution_id?: string | null
          request_data?: Json | null
          response_data?: Json | null
          response_status?: number | null
        }
        Update: {
          action?: string
          created_at?: string
          duration_ms?: number | null
          endpoint?: string | null
          erreur?: string | null
          id?: string
          integration_id?: string
          methode?: string | null
          mission_execution_id?: string | null
          request_data?: Json | null
          response_data?: Json | null
          response_status?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "integration_logs_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "client_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_logs_mission_execution_id_fkey"
            columns: ["mission_execution_id"]
            isOneToOne: false
            referencedRelation: "mission_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_templates: {
        Row: {
          actif: boolean | null
          actions_disponibles: Json | null
          categorie_id: string | null
          champs_config: Json
          code: string
          created_at: string
          description: string | null
          documentation_url: string | null
          endpoints_json: Json | null
          id: string
          logo_url: string | null
          nom: string
          populaire: boolean | null
          site_web: string | null
          test_endpoint: string | null
          type_auth: string
          updated_at: string
          webhooks_supportes: boolean | null
        }
        Insert: {
          actif?: boolean | null
          actions_disponibles?: Json | null
          categorie_id?: string | null
          champs_config?: Json
          code: string
          created_at?: string
          description?: string | null
          documentation_url?: string | null
          endpoints_json?: Json | null
          id?: string
          logo_url?: string | null
          nom: string
          populaire?: boolean | null
          site_web?: string | null
          test_endpoint?: string | null
          type_auth?: string
          updated_at?: string
          webhooks_supportes?: boolean | null
        }
        Update: {
          actif?: boolean | null
          actions_disponibles?: Json | null
          categorie_id?: string | null
          champs_config?: Json
          code?: string
          created_at?: string
          description?: string | null
          documentation_url?: string | null
          endpoints_json?: Json | null
          id?: string
          logo_url?: string | null
          nom?: string
          populaire?: boolean | null
          site_web?: string | null
          test_endpoint?: string | null
          type_auth?: string
          updated_at?: string
          webhooks_supportes?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "integration_templates_categorie_id_fkey"
            columns: ["categorie_id"]
            isOneToOne: false
            referencedRelation: "integration_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      integrations: {
        Row: {
          code: string
          created_at: string
          description: string | null
          id: string
          niveau_complexite: Database["public"]["Enums"]["niveau_complexite"]
          nom: string
        }
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          id?: string
          niveau_complexite?: Database["public"]["Enums"]["niveau_complexite"]
          nom: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          id?: string
          niveau_complexite?: Database["public"]["Enums"]["niveau_complexite"]
          nom?: string
        }
        Relationships: []
      }
      internal_agent_kpi: {
        Row: {
          agent_id: string | null
          avg_execution_time_ms: number | null
          created_at: string | null
          date: string
          executions_count: number | null
          executions_failed: number | null
          executions_success: number | null
          human_approvals_given: number | null
          human_rejections_given: number | null
          id: string
          tasks_completed: number | null
          tasks_requiring_human: number | null
          team_id: string | null
          total_tokens_used: number | null
        }
        Insert: {
          agent_id?: string | null
          avg_execution_time_ms?: number | null
          created_at?: string | null
          date?: string
          executions_count?: number | null
          executions_failed?: number | null
          executions_success?: number | null
          human_approvals_given?: number | null
          human_rejections_given?: number | null
          id?: string
          tasks_completed?: number | null
          tasks_requiring_human?: number | null
          team_id?: string | null
          total_tokens_used?: number | null
        }
        Update: {
          agent_id?: string | null
          avg_execution_time_ms?: number | null
          created_at?: string | null
          date?: string
          executions_count?: number | null
          executions_failed?: number | null
          executions_success?: number | null
          human_approvals_given?: number | null
          human_rejections_given?: number | null
          id?: string
          tasks_completed?: number | null
          tasks_requiring_human?: number | null
          team_id?: string | null
          total_tokens_used?: number | null
        }
        Relationships: []
      }
      internal_executions: {
        Row: {
          completed_at: string | null
          created_at: string | null
          current_task_id: string | null
          error_message: string | null
          execution_time_ms: number | null
          human_input_required: boolean | null
          human_input_responded_at: string | null
          human_input_response: string | null
          human_input_task_id: string | null
          id: string
          inputs: Json | null
          outputs: Json | null
          started_at: string | null
          status: string | null
          tasks_completed: number | null
          tasks_total: number | null
          team_id: string
          updated_at: string | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          current_task_id?: string | null
          error_message?: string | null
          execution_time_ms?: number | null
          human_input_required?: boolean | null
          human_input_responded_at?: string | null
          human_input_response?: string | null
          human_input_task_id?: string | null
          id?: string
          inputs?: Json | null
          outputs?: Json | null
          started_at?: string | null
          status?: string | null
          tasks_completed?: number | null
          tasks_total?: number | null
          team_id: string
          updated_at?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          current_task_id?: string | null
          error_message?: string | null
          execution_time_ms?: number | null
          human_input_required?: boolean | null
          human_input_responded_at?: string | null
          human_input_response?: string | null
          human_input_task_id?: string | null
          id?: string
          inputs?: Json | null
          outputs?: Json | null
          started_at?: string | null
          status?: string | null
          tasks_completed?: number | null
          tasks_total?: number | null
          team_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "internal_executions_current_task_id_fkey"
            columns: ["current_task_id"]
            isOneToOne: false
            referencedRelation: "internal_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "internal_executions_human_input_task_id_fkey"
            columns: ["human_input_task_id"]
            isOneToOne: false
            referencedRelation: "internal_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      internal_tasks: {
        Row: {
          actif: boolean | null
          agent_id: string | null
          async_execution: boolean | null
          context_task_ids: string[] | null
          created_at: string | null
          description: string
          expected_output: string | null
          human_input: boolean | null
          id: string
          nom_task: string
          ordre: number | null
          team_id: string
          updated_at: string | null
        }
        Insert: {
          actif?: boolean | null
          agent_id?: string | null
          async_execution?: boolean | null
          context_task_ids?: string[] | null
          created_at?: string | null
          description: string
          expected_output?: string | null
          human_input?: boolean | null
          id?: string
          nom_task: string
          ordre?: number | null
          team_id: string
          updated_at?: string | null
        }
        Update: {
          actif?: boolean | null
          agent_id?: string | null
          async_execution?: boolean | null
          context_task_ids?: string[] | null
          created_at?: string | null
          description?: string
          expected_output?: string | null
          human_input?: boolean | null
          id?: string
          nom_task?: string
          ordre?: number | null
          team_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      journal_activite: {
        Row: {
          action: string
          created_at: string
          date_action: string
          details: string | null
          effectue_par: string | null
          id: string
          objet_id: string
          type_objet: string
        }
        Insert: {
          action: string
          created_at?: string
          date_action?: string
          details?: string | null
          effectue_par?: string | null
          id?: string
          objet_id: string
          type_objet: string
        }
        Update: {
          action?: string
          created_at?: string
          date_action?: string
          details?: string | null
          effectue_par?: string | null
          id?: string
          objet_id?: string
          type_objet?: string
        }
        Relationships: []
      }
      kpi_definitions: {
        Row: {
          actif: boolean | null
          admin_visibility: boolean | null
          client_id: string | null
          color: string | null
          created_at: string
          description: string | null
          enabled: boolean | null
          formula: Json | null
          icon_name: string | null
          id: string
          key: string
          label: string
          ordre: number | null
          threshold: Json | null
          unit: string | null
          updated_at: string
          visibility: string
        }
        Insert: {
          actif?: boolean | null
          admin_visibility?: boolean | null
          client_id?: string | null
          color?: string | null
          created_at?: string
          description?: string | null
          enabled?: boolean | null
          formula?: Json | null
          icon_name?: string | null
          id?: string
          key: string
          label: string
          ordre?: number | null
          threshold?: Json | null
          unit?: string | null
          updated_at?: string
          visibility?: string
        }
        Update: {
          actif?: boolean | null
          admin_visibility?: boolean | null
          client_id?: string | null
          color?: string | null
          created_at?: string
          description?: string | null
          enabled?: boolean | null
          formula?: Json | null
          icon_name?: string | null
          id?: string
          key?: string
          label?: string
          ordre?: number | null
          threshold?: Json | null
          unit?: string | null
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "kpi_definitions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kpi_definitions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kpi_definitions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
        ]
      }
      kpi_events: {
        Row: {
          agent_id: string | null
          client_id: string | null
          created_at: string
          crew_id: string | null
          event_scope: string | null
          event_type: string
          id: string
          meta: Json | null
          projet_id: string | null
          user_id: string | null
          value: number | null
        }
        Insert: {
          agent_id?: string | null
          client_id?: string | null
          created_at?: string
          crew_id?: string | null
          event_scope?: string | null
          event_type: string
          id?: string
          meta?: Json | null
          projet_id?: string | null
          user_id?: string | null
          value?: number | null
        }
        Update: {
          agent_id?: string | null
          client_id?: string | null
          created_at?: string
          crew_id?: string | null
          event_scope?: string | null
          event_type?: string
          id?: string
          meta?: Json | null
          projet_id?: string | null
          user_id?: string | null
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "kpi_events_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kpi_events_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kpi_events_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kpi_events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kpi_events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kpi_events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "kpi_events_crew_id_fkey"
            columns: ["crew_id"]
            isOneToOne: false
            referencedRelation: "crews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kpi_events_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projets"
            referencedColumns: ["id"]
          },
        ]
      }
      kpi_snapshots: {
        Row: {
          client_id: string | null
          created_at: string
          id: string
          kpi_key: string
          meta: Json | null
          period_end: string
          period_start: string
          period_type: string
          value: number
        }
        Insert: {
          client_id?: string | null
          created_at?: string
          id?: string
          kpi_key: string
          meta?: Json | null
          period_end: string
          period_start: string
          period_type?: string
          value?: number
        }
        Update: {
          client_id?: string | null
          created_at?: string
          id?: string
          kpi_key?: string
          meta?: Json | null
          period_end?: string
          period_start?: string
          period_type?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "kpi_snapshots_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kpi_snapshots_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kpi_snapshots_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
        ]
      }
      leads: {
        Row: {
          annual_revenue: string | null
          apporteur_id: string | null
          company_name: string
          converted_client_id: string | null
          created_at: string
          email: string
          employee_count: string | null
          first_name: string
          id: string
          is_eligible: boolean | null
          last_name: string
          message: string | null
          notes_internes: string | null
          notification_sent: boolean | null
          phone: string | null
          position: string | null
          sector: string | null
          siret: string | null
          source: string
          status: Database["public"]["Enums"]["lead_status"]
          updated_at: string | null
          wants_contact: boolean | null
        }
        Insert: {
          annual_revenue?: string | null
          apporteur_id?: string | null
          company_name: string
          converted_client_id?: string | null
          created_at?: string
          email: string
          employee_count?: string | null
          first_name: string
          id?: string
          is_eligible?: boolean | null
          last_name: string
          message?: string | null
          notes_internes?: string | null
          notification_sent?: boolean | null
          phone?: string | null
          position?: string | null
          sector?: string | null
          siret?: string | null
          source: string
          status?: Database["public"]["Enums"]["lead_status"]
          updated_at?: string | null
          wants_contact?: boolean | null
        }
        Update: {
          annual_revenue?: string | null
          apporteur_id?: string | null
          company_name?: string
          converted_client_id?: string | null
          created_at?: string
          email?: string
          employee_count?: string | null
          first_name?: string
          id?: string
          is_eligible?: boolean | null
          last_name?: string
          message?: string | null
          notes_internes?: string | null
          notification_sent?: boolean | null
          phone?: string | null
          position?: string | null
          sector?: string | null
          siret?: string | null
          source?: string
          status?: Database["public"]["Enums"]["lead_status"]
          updated_at?: string | null
          wants_contact?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_apporteur_id_fkey"
            columns: ["apporteur_id"]
            isOneToOne: false
            referencedRelation: "partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_converted_client_id_fkey"
            columns: ["converted_client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_converted_client_id_fkey"
            columns: ["converted_client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_converted_client_id_fkey"
            columns: ["converted_client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
        ]
      }
      licences: {
        Row: {
          actif: boolean
          avertissement_envoye: boolean | null
          bloque_admin: boolean | null
          client_id: string
          created_at: string
          date_debut: string
          date_fin: string | null
          date_suspension: string | null
          grace_period_fin: string | null
          id: string
          motif_suspension: string | null
          nb_agents_autorises: number
          nb_utilisateurs_autorises: number
          plan: Database["public"]["Enums"]["plan_type"]
          projet_id: string | null
          suspendu_par: string | null
          updated_at: string
        }
        Insert: {
          actif?: boolean
          avertissement_envoye?: boolean | null
          bloque_admin?: boolean | null
          client_id: string
          created_at?: string
          date_debut: string
          date_fin?: string | null
          date_suspension?: string | null
          grace_period_fin?: string | null
          id?: string
          motif_suspension?: string | null
          nb_agents_autorises?: number
          nb_utilisateurs_autorises?: number
          plan?: Database["public"]["Enums"]["plan_type"]
          projet_id?: string | null
          suspendu_par?: string | null
          updated_at?: string
        }
        Update: {
          actif?: boolean
          avertissement_envoye?: boolean | null
          bloque_admin?: boolean | null
          client_id?: string
          created_at?: string
          date_debut?: string
          date_fin?: string | null
          date_suspension?: string | null
          grace_period_fin?: string | null
          id?: string
          motif_suspension?: string | null
          nb_agents_autorises?: number
          nb_utilisateurs_autorises?: number
          plan?: Database["public"]["Enums"]["plan_type"]
          projet_id?: string | null
          suspendu_par?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "licences_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "licences_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "licences_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "licences_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projets"
            referencedColumns: ["id"]
          },
        ]
      }
      lignes_documents: {
        Row: {
          created_at: string | null
          description: string
          document_id: string | null
          etape_accompagnement_id: string | null
          id: string
          ordre: number | null
          prix_unitaire: number
          quantite: number | null
          unite: string | null
        }
        Insert: {
          created_at?: string | null
          description: string
          document_id?: string | null
          etape_accompagnement_id?: string | null
          id?: string
          ordre?: number | null
          prix_unitaire: number
          quantite?: number | null
          unite?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string
          document_id?: string | null
          etape_accompagnement_id?: string | null
          id?: string
          ordre?: number | null
          prix_unitaire?: number
          quantite?: number | null
          unite?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lignes_documents_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lignes_documents_etape_accompagnement_id_fkey"
            columns: ["etape_accompagnement_id"]
            isOneToOne: false
            referencedRelation: "etapes_accompagnement"
            referencedColumns: ["id"]
          },
        ]
      }
      login_attempts: {
        Row: {
          attempted_at: string
          email: string
          id: string
          ip_address: string | null
          success: boolean
        }
        Insert: {
          attempted_at?: string
          email: string
          id?: string
          ip_address?: string | null
          success?: boolean
        }
        Update: {
          attempted_at?: string
          email?: string
          id?: string
          ip_address?: string | null
          success?: boolean
        }
        Relationships: []
      }
      mission_categories: {
        Row: {
          actif: boolean | null
          code: string
          couleur: string | null
          created_at: string
          description: string | null
          icone: string | null
          id: string
          nom: string
          ordre: number | null
        }
        Insert: {
          actif?: boolean | null
          code: string
          couleur?: string | null
          created_at?: string
          description?: string | null
          icone?: string | null
          id?: string
          nom: string
          ordre?: number | null
        }
        Update: {
          actif?: boolean | null
          code?: string
          couleur?: string | null
          created_at?: string
          description?: string | null
          icone?: string | null
          id?: string
          nom?: string
          ordre?: number | null
        }
        Relationships: []
      }
      mission_executions: {
        Row: {
          client_id: string | null
          completed_at: string | null
          cout_estime: number | null
          created_at: string
          declencheur: string | null
          duration_ms: number | null
          erreurs_json: Json | null
          id: string
          logs_json: Json | null
          mission_id: string
          progression_pourcent: number | null
          resultats_json: Json | null
          started_at: string | null
          statut: string
          tache_courante_id: string | null
          tokens_utilises: number | null
          variables_entree: Json | null
        }
        Insert: {
          client_id?: string | null
          completed_at?: string | null
          cout_estime?: number | null
          created_at?: string
          declencheur?: string | null
          duration_ms?: number | null
          erreurs_json?: Json | null
          id?: string
          logs_json?: Json | null
          mission_id: string
          progression_pourcent?: number | null
          resultats_json?: Json | null
          started_at?: string | null
          statut?: string
          tache_courante_id?: string | null
          tokens_utilises?: number | null
          variables_entree?: Json | null
        }
        Update: {
          client_id?: string | null
          completed_at?: string | null
          cout_estime?: number | null
          created_at?: string
          declencheur?: string | null
          duration_ms?: number | null
          erreurs_json?: Json | null
          id?: string
          logs_json?: Json | null
          mission_id?: string
          progression_pourcent?: number | null
          resultats_json?: Json | null
          started_at?: string | null
          statut?: string
          tache_courante_id?: string | null
          tokens_utilises?: number | null
          variables_entree?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "mission_executions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mission_executions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mission_executions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "mission_executions_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "agent_missions"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_tasks: {
        Row: {
          actif: boolean | null
          agent_assigne_id: string | null
          conditions_json: Json | null
          created_at: string
          dependances: string[] | null
          description: string | null
          entrees_json: Json | null
          id: string
          instructions: string | null
          mission_id: string
          nom: string
          ordre: number
          outils_requis: string[] | null
          retry_count: number | null
          sorties_attendues: Json | null
          timeout_seconds: number | null
          type_tache: string
        }
        Insert: {
          actif?: boolean | null
          agent_assigne_id?: string | null
          conditions_json?: Json | null
          created_at?: string
          dependances?: string[] | null
          description?: string | null
          entrees_json?: Json | null
          id?: string
          instructions?: string | null
          mission_id: string
          nom: string
          ordre?: number
          outils_requis?: string[] | null
          retry_count?: number | null
          sorties_attendues?: Json | null
          timeout_seconds?: number | null
          type_tache?: string
        }
        Update: {
          actif?: boolean | null
          agent_assigne_id?: string | null
          conditions_json?: Json | null
          created_at?: string
          dependances?: string[] | null
          description?: string | null
          entrees_json?: Json | null
          id?: string
          instructions?: string | null
          mission_id?: string
          nom?: string
          ordre?: number
          outils_requis?: string[] | null
          retry_count?: number | null
          sorties_attendues?: Json | null
          timeout_seconds?: number | null
          type_tache?: string
        }
        Relationships: [
          {
            foreignKeyName: "mission_tasks_agent_assigne_id_fkey"
            columns: ["agent_assigne_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mission_tasks_agent_assigne_id_fkey"
            columns: ["agent_assigne_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mission_tasks_agent_assigne_id_fkey"
            columns: ["agent_assigne_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mission_tasks_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "agent_missions"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_templates: {
        Row: {
          categorie_id: string | null
          code: string
          complexite: string | null
          created_at: string
          description: string | null
          duree_estimee_minutes: number | null
          est_public: boolean | null
          etapes_json: Json | null
          id: string
          instructions_systeme: string | null
          nom: string
          objectif: string | null
          outils_requis: string[] | null
          updated_at: string
          variables_requises: Json | null
        }
        Insert: {
          categorie_id?: string | null
          code: string
          complexite?: string | null
          created_at?: string
          description?: string | null
          duree_estimee_minutes?: number | null
          est_public?: boolean | null
          etapes_json?: Json | null
          id?: string
          instructions_systeme?: string | null
          nom: string
          objectif?: string | null
          outils_requis?: string[] | null
          updated_at?: string
          variables_requises?: Json | null
        }
        Update: {
          categorie_id?: string | null
          code?: string
          complexite?: string | null
          created_at?: string
          description?: string | null
          duree_estimee_minutes?: number | null
          est_public?: boolean | null
          etapes_json?: Json | null
          id?: string
          instructions_systeme?: string | null
          nom?: string
          objectif?: string | null
          outils_requis?: string[] | null
          updated_at?: string
          variables_requises?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "mission_templates_categorie_id_fkey"
            columns: ["categorie_id"]
            isOneToOne: false
            referencedRelation: "mission_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      modeles_document: {
        Row: {
          categorie: string | null
          code_interne: string
          created_at: string
          description: string | null
          genere_pdf: boolean
          id: string
          sections: Json | null
          titre: string
          type_contenu: string | null
          updated_at: string
          variables_disponibles: Json | null
          visible_admin: boolean
          visible_client: boolean
        }
        Insert: {
          categorie?: string | null
          code_interne: string
          created_at?: string
          description?: string | null
          genere_pdf?: boolean
          id?: string
          sections?: Json | null
          titre: string
          type_contenu?: string | null
          updated_at?: string
          variables_disponibles?: Json | null
          visible_admin?: boolean
          visible_client?: boolean
        }
        Update: {
          categorie?: string | null
          code_interne?: string
          created_at?: string
          description?: string | null
          genere_pdf?: boolean
          id?: string
          sections?: Json | null
          titre?: string
          type_contenu?: string | null
          updated_at?: string
          variables_disponibles?: Json | null
          visible_admin?: boolean
          visible_client?: boolean
        }
        Relationships: []
      }
      modeles_pdf: {
        Row: {
          actif: boolean
          blocs: Json
          configuration: Json
          created_at: string
          description: string | null
          id: string
          nom_affiche: string
          styles_globaux: Json
          type_document: string
          updated_at: string
        }
        Insert: {
          actif?: boolean
          blocs?: Json
          configuration?: Json
          created_at?: string
          description?: string | null
          id?: string
          nom_affiche: string
          styles_globaux?: Json
          type_document: string
          updated_at?: string
        }
        Update: {
          actif?: boolean
          blocs?: Json
          configuration?: Json
          created_at?: string
          description?: string | null
          id?: string
          nom_affiche?: string
          styles_globaux?: Json
          type_document?: string
          updated_at?: string
        }
        Relationships: []
      }
      modules_formation: {
        Row: {
          accessible_client: boolean
          code: string
          created_at: string
          description: string | null
          id: string
          niveau: Database["public"]["Enums"]["niveau_formation"]
          titre: string
          type_contenu: Database["public"]["Enums"]["type_contenu"]
          updated_at: string
          url_contenu: string | null
        }
        Insert: {
          accessible_client?: boolean
          code: string
          created_at?: string
          description?: string | null
          id?: string
          niveau?: Database["public"]["Enums"]["niveau_formation"]
          titre: string
          type_contenu?: Database["public"]["Enums"]["type_contenu"]
          updated_at?: string
          url_contenu?: string | null
        }
        Update: {
          accessible_client?: boolean
          code?: string
          created_at?: string
          description?: string | null
          id?: string
          niveau?: Database["public"]["Enums"]["niveau_formation"]
          titre?: string
          type_contenu?: Database["public"]["Enums"]["type_contenu"]
          updated_at?: string
          url_contenu?: string | null
        }
        Relationships: []
      }
      monitoring_ia: {
        Row: {
          agent_id: string
          commentaires: string | null
          created_at: string
          id: string
          nb_requetes: number
          periode: string
          score_satisfaction: number | null
          taux_erreur: number | null
          temps_moyen_reponse_ms: number | null
          updated_at: string
        }
        Insert: {
          agent_id: string
          commentaires?: string | null
          created_at?: string
          id?: string
          nb_requetes?: number
          periode: string
          score_satisfaction?: number | null
          taux_erreur?: number | null
          temps_moyen_reponse_ms?: number | null
          updated_at?: string
        }
        Update: {
          agent_id?: string
          commentaires?: string | null
          created_at?: string
          id?: string
          nb_requetes?: number
          periode?: string
          score_satisfaction?: number | null
          taux_erreur?: number | null
          temps_moyen_reponse_ms?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "monitoring_ia_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_ia"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications_admin: {
        Row: {
          created_at: string
          id: string
          lien: string | null
          lu: boolean
          message: string | null
          metadata: Json | null
          titre: string
          type: string
        }
        Insert: {
          created_at?: string
          id?: string
          lien?: string | null
          lu?: boolean
          message?: string | null
          metadata?: Json | null
          titre: string
          type: string
        }
        Update: {
          created_at?: string
          id?: string
          lien?: string | null
          lu?: boolean
          message?: string | null
          metadata?: Json | null
          titre?: string
          type?: string
        }
        Relationships: []
      }
      notifications_client: {
        Row: {
          client_id: string
          created_at: string
          id: string
          lien: string | null
          lu: boolean
          message: string | null
          titre: string
          type: string
          utilisateur_id: string | null
        }
        Insert: {
          client_id: string
          created_at?: string
          id?: string
          lien?: string | null
          lu?: boolean
          message?: string | null
          titre: string
          type: string
          utilisateur_id?: string | null
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          lien?: string | null
          lu?: boolean
          message?: string | null
          titre?: string
          type?: string
          utilisateur_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_client_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_client_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_client_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "notifications_client_utilisateur_id_fkey"
            columns: ["utilisateur_id"]
            isOneToOne: false
            referencedRelation: "utilisateurs_client"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications_partenaire: {
        Row: {
          created_at: string
          id: string
          lien: string | null
          lu: boolean
          message: string | null
          metadata: Json | null
          partenaire_id: string
          titre: string
          type: string
        }
        Insert: {
          created_at?: string
          id?: string
          lien?: string | null
          lu?: boolean
          message?: string | null
          metadata?: Json | null
          partenaire_id: string
          titre: string
          type: string
        }
        Update: {
          created_at?: string
          id?: string
          lien?: string | null
          lu?: boolean
          message?: string | null
          metadata?: Json | null
          partenaire_id?: string
          titre?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_partenaire_partenaire_id_fkey"
            columns: ["partenaire_id"]
            isOneToOne: false
            referencedRelation: "partenaires"
            referencedColumns: ["id"]
          },
        ]
      }
      numerotation_config: {
        Row: {
          annee_courante: number | null
          created_at: string | null
          dernier_numero: number | null
          format: string
          id: string
          padding: number | null
          prefixe: string
          reset_annuel: boolean | null
          type_document: string
          updated_at: string | null
        }
        Insert: {
          annee_courante?: number | null
          created_at?: string | null
          dernier_numero?: number | null
          format?: string
          id?: string
          padding?: number | null
          prefixe: string
          reset_annuel?: boolean | null
          type_document: string
          updated_at?: string | null
        }
        Update: {
          annee_courante?: number | null
          created_at?: string | null
          dernier_numero?: number | null
          format?: string
          id?: string
          padding?: number | null
          prefixe?: string
          reset_annuel?: boolean | null
          type_document?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      ollama_metrics: {
        Row: {
          agent_id: string | null
          client_id: string
          completion_tokens: number | null
          created_at: string | null
          crew_id: string | null
          endpoint: string | null
          error_message: string | null
          error_type: string | null
          execution_id: string | null
          id: string
          inference_time_ms: number | null
          metadata: Json | null
          model_name: string
          prompt_tokens: number | null
          source: string | null
          status: string | null
          total_latency_ms: number | null
          total_tokens: number | null
        }
        Insert: {
          agent_id?: string | null
          client_id: string
          completion_tokens?: number | null
          created_at?: string | null
          crew_id?: string | null
          endpoint?: string | null
          error_message?: string | null
          error_type?: string | null
          execution_id?: string | null
          id?: string
          inference_time_ms?: number | null
          metadata?: Json | null
          model_name: string
          prompt_tokens?: number | null
          source?: string | null
          status?: string | null
          total_latency_ms?: number | null
          total_tokens?: number | null
        }
        Update: {
          agent_id?: string | null
          client_id?: string
          completion_tokens?: number | null
          created_at?: string | null
          crew_id?: string | null
          endpoint?: string | null
          error_message?: string | null
          error_type?: string | null
          execution_id?: string | null
          id?: string
          inference_time_ms?: number | null
          metadata?: Json | null
          model_name?: string
          prompt_tokens?: number | null
          source?: string | null
          status?: string | null
          total_latency_ms?: number | null
          total_tokens?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ollama_metrics_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_ia"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ollama_metrics_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ollama_metrics_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ollama_metrics_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "ollama_metrics_execution_id_fkey"
            columns: ["execution_id"]
            isOneToOne: false
            referencedRelation: "executions_crewai"
            referencedColumns: ["id"]
          },
        ]
      }
      orchestrator_delegations: {
        Row: {
          created_at: string | null
          enabled: boolean | null
          id: string
          notes: string | null
          orchestrator_id: string
          priority: number | null
          specialist_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          enabled?: boolean | null
          id?: string
          notes?: string | null
          orchestrator_id: string
          priority?: number | null
          specialist_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          enabled?: boolean | null
          id?: string
          notes?: string | null
          orchestrator_id?: string
          priority?: number | null
          specialist_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orchestrator_delegations_orchestrator_id_fkey"
            columns: ["orchestrator_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orchestrator_delegations_orchestrator_id_fkey"
            columns: ["orchestrator_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orchestrator_delegations_orchestrator_id_fkey"
            columns: ["orchestrator_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orchestrator_delegations_specialist_id_fkey"
            columns: ["specialist_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orchestrator_delegations_specialist_id_fkey"
            columns: ["specialist_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orchestrator_delegations_specialist_id_fkey"
            columns: ["specialist_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
        ]
      }
      partenaires: {
        Row: {
          adresse: string | null
          created_at: string
          date_activation: string | null
          email: string
          id: string
          must_change_password: boolean | null
          nom_complet: string
          nom_structure: string | null
          notes_internes: string | null
          siret: string | null
          site_web: string | null
          statut: Database["public"]["Enums"]["partner_status"]
          taux_commission: number | null
          telephone: string | null
          temp_password_created_at: string | null
          type_partenaire: Database["public"]["Enums"]["partner_type"]
          updated_at: string
          user_id: string | null
        }
        Insert: {
          adresse?: string | null
          created_at?: string
          date_activation?: string | null
          email: string
          id?: string
          must_change_password?: boolean | null
          nom_complet: string
          nom_structure?: string | null
          notes_internes?: string | null
          siret?: string | null
          site_web?: string | null
          statut?: Database["public"]["Enums"]["partner_status"]
          taux_commission?: number | null
          telephone?: string | null
          temp_password_created_at?: string | null
          type_partenaire: Database["public"]["Enums"]["partner_type"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          adresse?: string | null
          created_at?: string
          date_activation?: string | null
          email?: string
          id?: string
          must_change_password?: boolean | null
          nom_complet?: string
          nom_structure?: string | null
          notes_internes?: string | null
          siret?: string | null
          site_web?: string | null
          statut?: Database["public"]["Enums"]["partner_status"]
          taux_commission?: number | null
          telephone?: string | null
          temp_password_created_at?: string | null
          type_partenaire?: Database["public"]["Enums"]["partner_type"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      partner_requests: {
        Row: {
          created_at: string
          date_demande: string
          date_traitement: string | null
          email: string
          id: string
          message: string | null
          nom_complet: string
          nom_structure: string | null
          notes_admin: string | null
          partenaire_id: string | null
          siret: string | null
          site_web: string | null
          statut: Database["public"]["Enums"]["partner_request_status"]
          telephone: string | null
          traite_par: string | null
          type_partenaire: Database["public"]["Enums"]["partner_type"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          date_demande?: string
          date_traitement?: string | null
          email: string
          id?: string
          message?: string | null
          nom_complet: string
          nom_structure?: string | null
          notes_admin?: string | null
          partenaire_id?: string | null
          siret?: string | null
          site_web?: string | null
          statut?: Database["public"]["Enums"]["partner_request_status"]
          telephone?: string | null
          traite_par?: string | null
          type_partenaire: Database["public"]["Enums"]["partner_type"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          date_demande?: string
          date_traitement?: string | null
          email?: string
          id?: string
          message?: string | null
          nom_complet?: string
          nom_structure?: string | null
          notes_admin?: string | null
          partenaire_id?: string | null
          siret?: string | null
          site_web?: string | null
          statut?: Database["public"]["Enums"]["partner_request_status"]
          telephone?: string | null
          traite_par?: string | null
          type_partenaire?: Database["public"]["Enums"]["partner_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_requests_partenaire_id_fkey"
            columns: ["partenaire_id"]
            isOneToOne: false
            referencedRelation: "partenaires"
            referencedColumns: ["id"]
          },
        ]
      }
      progressions_formation: {
        Row: {
          date_mise_a_jour: string
          id: string
          module_id: string
          statut: Database["public"]["Enums"]["etape_statut"]
          utilisateur_id: string
        }
        Insert: {
          date_mise_a_jour?: string
          id?: string
          module_id: string
          statut?: Database["public"]["Enums"]["etape_statut"]
          utilisateur_id: string
        }
        Update: {
          date_mise_a_jour?: string
          id?: string
          module_id?: string
          statut?: Database["public"]["Enums"]["etape_statut"]
          utilisateur_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "progressions_formation_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules_formation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "progressions_formation_utilisateur_id_fkey"
            columns: ["utilisateur_id"]
            isOneToOne: false
            referencedRelation: "utilisateurs_client"
            referencedColumns: ["id"]
          },
        ]
      }
      projets: {
        Row: {
          client_id: string
          created_at: string
          date_debut: string | null
          etape_actuelle_id: string | null
          id: string
          nom_projet: string
          statut: Database["public"]["Enums"]["projet_statut"]
          updated_at: string
        }
        Insert: {
          client_id: string
          created_at?: string
          date_debut?: string | null
          etape_actuelle_id?: string | null
          id?: string
          nom_projet: string
          statut?: Database["public"]["Enums"]["projet_statut"]
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          date_debut?: string | null
          etape_actuelle_id?: string | null
          id?: string
          nom_projet?: string
          statut?: Database["public"]["Enums"]["projet_statut"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projets_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projets_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projets_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "projets_etape_actuelle_id_fkey"
            columns: ["etape_actuelle_id"]
            isOneToOne: false
            referencedRelation: "etapes_accompagnement"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limits: {
        Row: {
          attempted_at: string
          function_name: string
          id: string
          ip_address: string
        }
        Insert: {
          attempted_at?: string
          function_name: string
          id?: string
          ip_address: string
        }
        Update: {
          attempted_at?: string
          function_name?: string
          id?: string
          ip_address?: string
        }
        Relationships: []
      }
      ressources_exclusives: {
        Row: {
          categorie: Database["public"]["Enums"]["categorie_ressource"]
          created_at: string
          description: string | null
          id: string
          niveau_acces: Database["public"]["Enums"]["plan_type"]
          titre: string
          updated_at: string
          url_telechargement: string | null
        }
        Insert: {
          categorie: Database["public"]["Enums"]["categorie_ressource"]
          created_at?: string
          description?: string | null
          id?: string
          niveau_acces?: Database["public"]["Enums"]["plan_type"]
          titre: string
          updated_at?: string
          url_telechargement?: string | null
        }
        Update: {
          categorie?: Database["public"]["Enums"]["categorie_ressource"]
          created_at?: string
          description?: string | null
          id?: string
          niveau_acces?: Database["public"]["Enums"]["plan_type"]
          titre?: string
          updated_at?: string
          url_telechargement?: string | null
        }
        Relationships: []
      }
      server_control: {
        Row: {
          auto_enabled: boolean
          created_at: string
          id: string
          idle_minutes: number
          last_activity_at: string
          last_known_status: string
          starting: boolean
          starting_until: string | null
          updated_at: string
        }
        Insert: {
          auto_enabled?: boolean
          created_at?: string
          id?: string
          idle_minutes?: number
          last_activity_at?: string
          last_known_status?: string
          starting?: boolean
          starting_until?: string | null
          updated_at?: string
        }
        Update: {
          auto_enabled?: boolean
          created_at?: string
          id?: string
          idle_minutes?: number
          last_activity_at?: string
          last_known_status?: string
          starting?: boolean
          starting_until?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      session_tokens: {
        Row: {
          api_key_id: string | null
          client_id: string
          created_at: string | null
          expires_at: string
          id: string
          ip_address: string | null
          last_activity_at: string | null
          revoked: boolean | null
          revoked_reason: string | null
          scope: string | null
          token: string
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          api_key_id?: string | null
          client_id: string
          created_at?: string | null
          expires_at: string
          id?: string
          ip_address?: string | null
          last_activity_at?: string | null
          revoked?: boolean | null
          revoked_reason?: string | null
          scope?: string | null
          token: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          api_key_id?: string | null
          client_id?: string
          created_at?: string | null
          expires_at?: string
          id?: string
          ip_address?: string | null
          last_activity_at?: string | null
          revoked?: boolean | null
          revoked_reason?: string | null
          scope?: string | null
          token?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "session_tokens_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "cles_api"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_tokens_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_tokens_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_tokens_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
        ]
      }
      sub_agents: {
        Row: {
          capability_type: string
          created_at: string | null
          description: string | null
          icon_name: string | null
          id: string
          instructions: string | null
          is_active: boolean | null
          nom: string
          tools_config: Json | null
          updated_at: string | null
        }
        Insert: {
          capability_type?: string
          created_at?: string | null
          description?: string | null
          icon_name?: string | null
          id?: string
          instructions?: string | null
          is_active?: boolean | null
          nom: string
          tools_config?: Json | null
          updated_at?: string | null
        }
        Update: {
          capability_type?: string
          created_at?: string | null
          description?: string | null
          icon_name?: string | null
          id?: string
          instructions?: string | null
          is_active?: boolean | null
          nom?: string
          tools_config?: Json | null
          updated_at?: string | null
        }
        Relationships: []
      }
      suggestions_ia_ops: {
        Row: {
          agent_id: string
          contenu: string
          created_at: string
          id: string
          periode: string | null
          priorite: Database["public"]["Enums"]["priorite"]
          traite: boolean
          type_suggestion: Database["public"]["Enums"]["suggestion_type"]
          updated_at: string
        }
        Insert: {
          agent_id: string
          contenu: string
          created_at?: string
          id?: string
          periode?: string | null
          priorite?: Database["public"]["Enums"]["priorite"]
          traite?: boolean
          type_suggestion: Database["public"]["Enums"]["suggestion_type"]
          updated_at?: string
        }
        Update: {
          agent_id?: string
          contenu?: string
          created_at?: string
          id?: string
          periode?: string | null
          priorite?: Database["public"]["Enums"]["priorite"]
          traite?: boolean
          type_suggestion?: Database["public"]["Enums"]["suggestion_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "suggestions_ia_ops_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_ia"
            referencedColumns: ["id"]
          },
        ]
      }
      suivi_demandes_aides: {
        Row: {
          action: string
          aide_document_id: string
          created_at: string
          date_action: string
          date_prochaine_action: string | null
          description: string | null
          document_joint: string | null
          effectue_par: string
          id: string
          prochaine_action: string | null
        }
        Insert: {
          action: string
          aide_document_id: string
          created_at?: string
          date_action?: string
          date_prochaine_action?: string | null
          description?: string | null
          document_joint?: string | null
          effectue_par: string
          id?: string
          prochaine_action?: string | null
        }
        Update: {
          action?: string
          aide_document_id?: string
          created_at?: string
          date_action?: string
          date_prochaine_action?: string | null
          description?: string | null
          document_joint?: string | null
          effectue_par?: string
          id?: string
          prochaine_action?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "suivi_demandes_aides_aide_document_id_fkey"
            columns: ["aide_document_id"]
            isOneToOne: false
            referencedRelation: "aides_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_logs: {
        Row: {
          client_id: string
          completed_at: string | null
          created_at: string | null
          error_message: string | null
          id: string
          payload: Json | null
          response: Json | null
          status: string | null
          sync_type: string
        }
        Insert: {
          client_id: string
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          payload?: Json | null
          response?: Json | null
          status?: string | null
          sync_type: string
        }
        Update: {
          client_id?: string
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          payload?: Json | null
          response?: Json | null
          status?: string | null
          sync_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "sync_logs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sync_logs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sync_logs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
        ]
      }
      task_executions: {
        Row: {
          completed_at: string | null
          created_at: string
          duration_ms: number | null
          entrees_json: Json | null
          erreur: string | null
          id: string
          logs_json: Json | null
          mission_execution_id: string
          sorties_json: Json | null
          started_at: string | null
          statut: string
          task_id: string
          tentatives: number | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          duration_ms?: number | null
          entrees_json?: Json | null
          erreur?: string | null
          id?: string
          logs_json?: Json | null
          mission_execution_id: string
          sorties_json?: Json | null
          started_at?: string | null
          statut?: string
          task_id: string
          tentatives?: number | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          duration_ms?: number | null
          entrees_json?: Json | null
          erreur?: string | null
          id?: string
          logs_json?: Json | null
          mission_execution_id?: string
          sorties_json?: Json | null
          started_at?: string | null
          statut?: string
          task_id?: string
          tentatives?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "task_executions_mission_execution_id_fkey"
            columns: ["mission_execution_id"]
            isOneToOne: false
            referencedRelation: "mission_executions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_executions_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "mission_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          actif: boolean | null
          agent_id: string | null
          async_execution: boolean | null
          context_required: string[] | null
          created_at: string
          crew_id: string
          description: string
          expected_output: string | null
          human_input: boolean | null
          id: string
          instructions: string | null
          nom: string
          ordre: number | null
          priority: number | null
          tools_recommended: string[] | null
          updated_at: string
        }
        Insert: {
          actif?: boolean | null
          agent_id?: string | null
          async_execution?: boolean | null
          context_required?: string[] | null
          created_at?: string
          crew_id: string
          description: string
          expected_output?: string | null
          human_input?: boolean | null
          id?: string
          instructions?: string | null
          nom: string
          ordre?: number | null
          priority?: number | null
          tools_recommended?: string[] | null
          updated_at?: string
        }
        Update: {
          actif?: boolean | null
          agent_id?: string | null
          async_execution?: boolean | null
          context_required?: string[] | null
          created_at?: string
          crew_id?: string
          description?: string
          expected_output?: string | null
          human_input?: boolean | null
          id?: string
          instructions?: string | null
          nom?: string
          ordre?: number | null
          priority?: number | null
          tools_recommended?: string[] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_crew_id_fkey"
            columns: ["crew_id"]
            isOneToOne: false
            referencedRelation: "crews"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks_crewai: {
        Row: {
          agent_id: string | null
          async_execution: boolean | null
          config: Json | null
          context_task_ids: string[] | null
          created_at: string | null
          crew_id: string
          description: string
          expected_output: string | null
          human_input: boolean | null
          id: string
          nom_task: string
          ordre: number | null
        }
        Insert: {
          agent_id?: string | null
          async_execution?: boolean | null
          config?: Json | null
          context_task_ids?: string[] | null
          created_at?: string | null
          crew_id: string
          description: string
          expected_output?: string | null
          human_input?: boolean | null
          id?: string
          nom_task: string
          ordre?: number | null
        }
        Update: {
          agent_id?: string | null
          async_execution?: boolean | null
          config?: Json | null
          context_task_ids?: string[] | null
          created_at?: string | null
          crew_id?: string
          description?: string
          expected_output?: string | null
          human_input?: boolean | null
          id?: string
          nom_task?: string
          ordre?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "tasks_crewai_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_ia"
            referencedColumns: ["id"]
          },
        ]
      }
      tests_sandbox: {
        Row: {
          agent_id: string | null
          created_at: string
          date_test: string
          id: string
          projet_id: string
          prompt_test: string
          reponse_obtenue: string | null
        }
        Insert: {
          agent_id?: string | null
          created_at?: string
          date_test?: string
          id?: string
          projet_id: string
          prompt_test: string
          reponse_obtenue?: string | null
        }
        Update: {
          agent_id?: string | null
          created_at?: string
          date_test?: string
          id?: string
          projet_id?: string
          prompt_test?: string
          reponse_obtenue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tests_sandbox_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents_ia"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tests_sandbox_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projets"
            referencedColumns: ["id"]
          },
        ]
      }
      tickets_support: {
        Row: {
          assigne_a: string | null
          categorie: Database["public"]["Enums"]["ticket_categorie"]
          client_id: string
          commentaires_internes: string | null
          created_at: string
          cree_par: string | null
          date_cloture: string | null
          description: string | null
          id: string
          priorite: Database["public"]["Enums"]["priorite"]
          projet_id: string | null
          statut: Database["public"]["Enums"]["ticket_statut"]
          titre: string
          updated_at: string
        }
        Insert: {
          assigne_a?: string | null
          categorie?: Database["public"]["Enums"]["ticket_categorie"]
          client_id: string
          commentaires_internes?: string | null
          created_at?: string
          cree_par?: string | null
          date_cloture?: string | null
          description?: string | null
          id?: string
          priorite?: Database["public"]["Enums"]["priorite"]
          projet_id?: string | null
          statut?: Database["public"]["Enums"]["ticket_statut"]
          titre: string
          updated_at?: string
        }
        Update: {
          assigne_a?: string | null
          categorie?: Database["public"]["Enums"]["ticket_categorie"]
          client_id?: string
          commentaires_internes?: string | null
          created_at?: string
          cree_par?: string | null
          date_cloture?: string | null
          description?: string | null
          id?: string
          priorite?: Database["public"]["Enums"]["priorite"]
          projet_id?: string | null
          statut?: Database["public"]["Enums"]["ticket_statut"]
          titre?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tickets_support_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_support_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_support_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "tickets_support_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projets"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_gateway_logs: {
        Row: {
          action: string | null
          api_key_id: string | null
          client_id: string
          created_at: string
          deployment_id: string | null
          duration_ms: number | null
          error_message: string | null
          id: string
          params_hash: string | null
          request_origin: string | null
          response_status: number | null
          response_summary: string | null
          tool_code: string
        }
        Insert: {
          action?: string | null
          api_key_id?: string | null
          client_id: string
          created_at?: string
          deployment_id?: string | null
          duration_ms?: number | null
          error_message?: string | null
          id?: string
          params_hash?: string | null
          request_origin?: string | null
          response_status?: number | null
          response_summary?: string | null
          tool_code: string
        }
        Update: {
          action?: string | null
          api_key_id?: string | null
          client_id?: string
          created_at?: string
          deployment_id?: string | null
          duration_ms?: number | null
          error_message?: string | null
          id?: string
          params_hash?: string | null
          request_origin?: string | null
          response_status?: number | null
          response_summary?: string | null
          tool_code?: string
        }
        Relationships: []
      }
      tool_rate_limits: {
        Row: {
          client_id: string
          id: string
          request_count: number
          tool_code: string
          window_start: string
          window_type: string
        }
        Insert: {
          client_id: string
          id?: string
          request_count?: number
          tool_code: string
          window_start: string
          window_type: string
        }
        Update: {
          client_id?: string
          id?: string
          request_count?: number
          tool_code?: string
          window_start?: string
          window_type?: string
        }
        Relationships: []
      }
      tool_templates: {
        Row: {
          actif: boolean | null
          categorie: Database["public"]["Enums"]["tool_category"]
          code: string
          created_at: string
          description: string | null
          documentation_url: string | null
          icon_name: string | null
          id: string
          nom: string
          optional_secrets: string[] | null
          required_secrets: string[] | null
        }
        Insert: {
          actif?: boolean | null
          categorie: Database["public"]["Enums"]["tool_category"]
          code: string
          created_at?: string
          description?: string | null
          documentation_url?: string | null
          icon_name?: string | null
          id?: string
          nom: string
          optional_secrets?: string[] | null
          required_secrets?: string[] | null
        }
        Update: {
          actif?: boolean | null
          categorie?: Database["public"]["Enums"]["tool_category"]
          code?: string
          created_at?: string
          description?: string | null
          documentation_url?: string | null
          icon_name?: string | null
          id?: string
          nom?: string
          optional_secrets?: string[] | null
          required_secrets?: string[] | null
        }
        Relationships: []
      }
      types_document_client: {
        Row: {
          categorie: string | null
          code_interne: string
          created_at: string
          description: string | null
          frequence: Database["public"]["Enums"]["frequence_document"]
          id: string
          obligatoire: boolean
          titre: string
        }
        Insert: {
          categorie?: string | null
          code_interne: string
          created_at?: string
          description?: string | null
          frequence?: Database["public"]["Enums"]["frequence_document"]
          id?: string
          obligatoire?: boolean
          titre: string
        }
        Update: {
          categorie?: string | null
          code_interne?: string
          created_at?: string
          description?: string | null
          frequence?: Database["public"]["Enums"]["frequence_document"]
          id?: string
          obligatoire?: boolean
          titre?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      utilisateurs_client: {
        Row: {
          actif: boolean
          client_id: string
          created_at: string
          derniere_connexion: string | null
          email: string
          equipe_id: string | null
          google_id: string | null
          id: string
          mode_auth: Database["public"]["Enums"]["auth_mode"]
          must_change_password: boolean | null
          nom_complet: string
          role_client: Database["public"]["Enums"]["client_user_role"]
          telephone: string | null
          temp_password_created_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          actif?: boolean
          client_id: string
          created_at?: string
          derniere_connexion?: string | null
          email: string
          equipe_id?: string | null
          google_id?: string | null
          id?: string
          mode_auth?: Database["public"]["Enums"]["auth_mode"]
          must_change_password?: boolean | null
          nom_complet: string
          role_client?: Database["public"]["Enums"]["client_user_role"]
          telephone?: string | null
          temp_password_created_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          actif?: boolean
          client_id?: string
          created_at?: string
          derniere_connexion?: string | null
          email?: string
          equipe_id?: string | null
          google_id?: string | null
          id?: string
          mode_auth?: Database["public"]["Enums"]["auth_mode"]
          must_change_password?: boolean | null
          nom_complet?: string
          role_client?: Database["public"]["Enums"]["client_user_role"]
          telephone?: string | null
          temp_password_created_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "utilisateurs_client_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "utilisateurs_client_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "utilisateurs_client_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "utilisateurs_client_equipe_id_fkey"
            columns: ["equipe_id"]
            isOneToOne: false
            referencedRelation: "equipes_client"
            referencedColumns: ["id"]
          },
        ]
      }
      workflows_ia: {
        Row: {
          acteurs: string | null
          actions: string | null
          created_at: string
          declencheur: string | null
          entrees: string | null
          id: string
          nom_workflow: string
          objectif: string | null
          outils_impliques: string | null
          processus_concerne: string | null
          projet_id: string
          sorties: string | null
          statut: Database["public"]["Enums"]["workflow_statut"]
          updated_at: string
        }
        Insert: {
          acteurs?: string | null
          actions?: string | null
          created_at?: string
          declencheur?: string | null
          entrees?: string | null
          id?: string
          nom_workflow: string
          objectif?: string | null
          outils_impliques?: string | null
          processus_concerne?: string | null
          projet_id: string
          sorties?: string | null
          statut?: Database["public"]["Enums"]["workflow_statut"]
          updated_at?: string
        }
        Update: {
          acteurs?: string | null
          actions?: string | null
          created_at?: string
          declencheur?: string | null
          entrees?: string | null
          id?: string
          nom_workflow?: string
          objectif?: string | null
          outils_impliques?: string | null
          processus_concerne?: string | null
          projet_id?: string
          sorties?: string | null
          statut?: Database["public"]["Enums"]["workflow_statut"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflows_ia_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projets"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      agents_hierarchie: {
        Row: {
          actif: boolean | null
          allow_delegation: boolean | null
          backstory_crewai: string | null
          categorie: string | null
          config_crewai: Json | null
          created_at: string | null
          created_by: string | null
          description: string | null
          domaine_fonctionnel: string | null
          est_public: boolean | null
          est_template: boolean | null
          goal_crewai: string | null
          icon_name: string | null
          id: string | null
          instructions: string | null
          limites: string | null
          max_iter: number | null
          max_rpm: number | null
          mission: string | null
          niveau: number | null
          nom: string | null
          nom_agent: string | null
          nombre_sous_agents: number | null
          ordre_dans_parent: number | null
          parent_agent_id: string | null
          parent_nom: string | null
          parent_prenom: string | null
          prenom: string | null
          role_crewai: string | null
          sources_donnees: string | null
          tools_crewai: Json | null
          updated_at: string | null
          usage_type: string | null
          version: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agents_parent_agent_id_fkey"
            columns: ["parent_agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agents_parent_agent_id_fkey"
            columns: ["parent_agent_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agents_parent_agent_id_fkey"
            columns: ["parent_agent_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
        ]
      }
      agents_with_models: {
        Row: {
          actif: boolean | null
          agent_type: string | null
          allow_delegation: boolean | null
          autonomous_actions: string[] | null
          backstory_crewai: string | null
          can_generate_images: boolean | null
          can_request_files: boolean | null
          categorie: string | null
          comfyui_workflows: string[] | null
          config_crewai: Json | null
          created_at: string | null
          created_by: string | null
          default_image_style: string | null
          deliverable_types: string[] | null
          deployment_config: Json | null
          description: string | null
          domaine_fonctionnel: string | null
          est_public: boolean | null
          est_template: boolean | null
          expertise_level: string | null
          goal_crewai: string | null
          guardrails_config: Json | null
          icon_name: string | null
          id: string | null
          image_generation_enabled: boolean | null
          image_quality_preset: string | null
          instructions: string | null
          knowledge_sources: Json | null
          learning_config: Json | null
          learning_enabled: boolean | null
          limites: string | null
          max_iter: number | null
          max_rpm: number | null
          memory_config: Json | null
          memory_sharing: string | null
          memory_type: string | null
          mission: string | null
          modalities: string[] | null
          models: Json | null
          niveau: number | null
          nom: string | null
          nom_agent: string | null
          ordre_dans_parent: number | null
          output_format: string | null
          parent_agent_id: string | null
          prenom: string | null
          quality_standards: Json | null
          required_context: string[] | null
          requires_human_validation: boolean | null
          role_crewai: string | null
          sources_donnees: string | null
          tools_crewai: Json | null
          updated_at: string | null
          usage_type: string | null
          use_memory: boolean | null
          validation_types: string[] | null
          version: string | null
          video_generation_enabled: boolean | null
          video_model: string | null
          vision_enabled: boolean | null
          vision_instructions: string | null
          vision_model: string | null
          workflow_config: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "agents_parent_agent_id_fkey"
            columns: ["parent_agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agents_parent_agent_id_fkey"
            columns: ["parent_agent_id"]
            isOneToOne: false
            referencedRelation: "agents_hierarchie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agents_parent_agent_id_fkey"
            columns: ["parent_agent_id"]
            isOneToOne: false
            referencedRelation: "agents_with_models"
            referencedColumns: ["id"]
          },
        ]
      }
      clients_vue_partenaires: {
        Row: {
          apporteur_id: string | null
          created_at: string | null
          id: string | null
          nom_entreprise: string | null
          secteur_activite: string | null
        }
        Insert: {
          apporteur_id?: string | null
          created_at?: string | null
          id?: string | null
          nom_entreprise?: string | null
          secteur_activite?: string | null
        }
        Update: {
          apporteur_id?: string | null
          created_at?: string | null
          id?: string | null
          nom_entreprise?: string | null
          secteur_activite?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clients_apporteur_id_fkey"
            columns: ["apporteur_id"]
            isOneToOne: false
            referencedRelation: "partenaires"
            referencedColumns: ["id"]
          },
        ]
      }
      kpi_calculated: {
        Row: {
          avg_processing_time_ms: number | null
          client_id: string | null
          contents_approved: number | null
          contents_reviewed: number | null
          documents_analyzed: number | null
          images_generated: number | null
          total_operations: number | null
          total_tokens_used: number | null
        }
        Insert: {
          avg_processing_time_ms?: never
          client_id?: string | null
          contents_approved?: never
          contents_reviewed?: never
          documents_analyzed?: never
          images_generated?: never
          total_operations?: never
          total_tokens_used?: never
        }
        Update: {
          avg_processing_time_ms?: never
          client_id?: string | null
          contents_approved?: never
          contents_reviewed?: never
          documents_analyzed?: never
          images_generated?: never
          total_operations?: never
          total_tokens_used?: never
        }
        Relationships: []
      }
      ollama_client_stats: {
        Row: {
          avg_latency_ms: number | null
          client_id: string | null
          date: string | null
          error_rate: number | null
          failed_requests: number | null
          model_name: string | null
          source: string | null
          successful_requests: number | null
          total_requests: number | null
          total_tokens: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ollama_metrics_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ollama_metrics_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients_vue_partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ollama_metrics_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "kpi_calculated"
            referencedColumns: ["client_id"]
          },
        ]
      }
      ollama_model_stats: {
        Row: {
          avg_inference_ms: number | null
          avg_latency_ms: number | null
          avg_tokens_per_request: number | null
          date: string | null
          error_rate: number | null
          failed_requests: number | null
          model_name: string | null
          p50_latency_ms: number | null
          p95_latency_ms: number | null
          p99_latency_ms: number | null
          successful_requests: number | null
          timeout_requests: number | null
          total_completion_tokens: number | null
          total_prompt_tokens: number | null
          total_requests: number | null
          total_tokens: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      activate_deployment_killswitch: {
        Args: { p_deployment_id: string; p_reason?: string }
        Returns: boolean
      }
      admin_list_public_tables: {
        Args: never
        Returns: {
          table_name: string
        }[]
      }
      calculate_hours_saved: {
        Args: {
          p_client_id: string
          p_end_date?: string
          p_start_date?: string
        }
        Returns: number
      }
      calculate_value_saved: {
        Args: {
          p_client_id: string
          p_end_date?: string
          p_start_date?: string
        }
        Returns: number
      }
      check_api_rate_limit: {
        Args: { p_api_key_id: string; p_rate_limit: number }
        Returns: boolean
      }
      check_client_licence: {
        Args: { p_client_id: string }
        Returns: {
          error_code: string
          error_message: string
          grace_period_ends: string
          licence_expires_at: string
          valid: boolean
        }[]
      }
      check_rate_limit: {
        Args: {
          check_function: string
          check_ip: string
          max_requests: number
          window_seconds: number
        }
        Returns: boolean
      }
      cleanup_expired_session_tokens: { Args: never; Returns: number }
      cleanup_old_login_attempts: { Args: never; Returns: undefined }
      cleanup_old_rate_limits: { Args: never; Returns: undefined }
      create_client_notification: {
        Args: {
          p_client_id: string
          p_lien?: string
          p_message?: string
          p_titre: string
          p_type: string
        }
        Returns: undefined
      }
      deactivate_deployment_killswitch: {
        Args: { p_deployment_id: string }
        Returns: boolean
      }
      deploy_agent_to_client: {
        Args: {
          p_agent_id: string
          p_auto_renew_days?: number
          p_client_id: string
          p_endpoint_url?: string
          p_projet_id?: string
        }
        Returns: string
      }
      deploy_crew_to_client: {
        Args: { p_client_id: string; p_crew_id: string; p_projet_id?: string }
        Returns: string
      }
      deploy_sub_agents: {
        Args: {
          p_client_id: string
          p_crew_deployment_id: string
          p_parent_agent_id: string
          p_parent_deployment_id: string
          p_projet_id: string
        }
        Returns: undefined
      }
      estimate_hours_saved: {
        Args: { p_duration_ms: number; p_operation_type: string }
        Returns: number
      }
      estimate_value_saved: {
        Args: { p_duration_ms: number; p_operation_type: string }
        Returns: number
      }
      get_admin_client_kpi_detail: {
        Args: {
          p_client_id: string
          p_end_date?: string
          p_start_date?: string
        }
        Returns: Json
      }
      get_admin_kpi_overview: {
        Args: {
          p_client_ids?: string[]
          p_end_date?: string
          p_start_date?: string
        }
        Returns: Json
      }
      get_client_api_keys: {
        Args: never
        Returns: {
          active: boolean
          cle_masquee: string
          client_id: string
          commentaire: string
          date_expiration: string
          date_generation: string
          id: string
          projet_id: string
        }[]
      }
      get_client_kpi_dashboard: {
        Args: {
          p_client_id: string
          p_end_date?: string
          p_start_date?: string
          p_user_role: string
        }
        Returns: Json
      }
      get_crew_orchestrator: {
        Args: { p_crew_id: string }
        Returns: {
          agent_id: string
          agent_nom: string
          agent_prenom: string
          goal_crewai: string
          instructions: string
          role_crewai: string
        }[]
      }
      get_crew_specialists: {
        Args: { p_crew_id: string }
        Returns: {
          agent_id: string
          agent_nom: string
          agent_prenom: string
          categorie: string
          goal_crewai: string
          instructions: string
          ordre: number
          role_crewai: string
        }[]
      }
      get_deposit_total_for_quote: {
        Args: { quote_id: string }
        Returns: number
      }
      get_enhanced_kpi_dashboard: {
        Args: {
          p_client_id: string
          p_end_date?: string
          p_start_date?: string
          p_user_role: string
        }
        Returns: Json
      }
      get_kpi_benchmarks: {
        Args: { p_end_date?: string; p_sector?: string; p_start_date?: string }
        Returns: Json
      }
      get_lockout_remaining: { Args: { check_email: string }; Returns: number }
      get_next_document_number: { Args: { doc_type: string }; Returns: string }
      get_or_create_whatsapp_conversation: {
        Args: { p_phone: string; p_user_id?: string }
        Returns: string
      }
      get_partner_id: { Args: never; Returns: string }
      get_signature_request_by_token: {
        Args: { p_token: string }
        Returns: {
          commentaire_refus: string
          date_demande: string
          date_expiration: string
          date_signature: string
          demandeur_email: string
          document_fichier: string
          document_hash: string
          document_id: string
          document_titre: string
          id: string
          signataire_email: string
          signataire_nom: string
          signataire_telephone: string
          sms_verified: boolean
          statut: string
        }[]
      }
      get_user_client_id: { Args: never; Returns: string }
      get_visible_kpi_definitions: {
        Args: { p_client_id: string; p_user_role: string }
        Returns: {
          actif: boolean | null
          admin_visibility: boolean | null
          client_id: string | null
          color: string | null
          created_at: string
          description: string | null
          enabled: boolean | null
          formula: Json | null
          icon_name: string | null
          id: string
          key: string
          label: string
          ordre: number | null
          threshold: Json | null
          unit: string | null
          updated_at: string
          visibility: string
        }[]
        SetofOptions: {
          from: "*"
          to: "kpi_definitions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_api_key_usage: {
        Args: { p_api_key_id: string }
        Returns: undefined
      }
      is_admin: { Args: never; Returns: boolean }
      is_apporteur_affaires: { Args: never; Returns: boolean }
      is_client_admin: { Args: never; Returns: boolean }
      is_consultant_bpi: { Args: never; Returns: boolean }
      is_finance: { Args: never; Returns: boolean }
      is_login_blocked: { Args: { check_email: string }; Returns: boolean }
      is_referent_ia: { Args: never; Returns: boolean }
      log_kpi_event: {
        Args: {
          p_agent_id?: string
          p_client_id: string
          p_crew_id?: string
          p_event_type: string
          p_meta?: Json
          p_projet_id?: string
          p_user_id?: string
          p_value?: number
        }
        Returns: string
      }
      mark_key_pending_renewal: { Args: { p_key_id: string }; Returns: boolean }
      preview_next_document_number: {
        Args: { doc_type: string }
        Returns: string
      }
      renew_api_key: {
        Args: {
          p_approved_by?: string
          p_key_id: string
          p_renewal_type: string
        }
        Returns: {
          new_expiration: string
          new_key: string
          success: boolean
        }[]
      }
      toggle_kpi_enabled: {
        Args: { p_client_id: string; p_enabled: boolean; p_kpi_key: string }
        Returns: boolean
      }
      update_kpi_threshold: {
        Args: { p_client_id: string; p_kpi_key: string; p_threshold: Json }
        Returns: boolean
      }
      validate_agent_deployment: {
        Args: { p_api_key: string }
        Returns: {
          agent_config: Json
          deployment_id: string
          error_code: string
          expires_at: string
          valid: boolean
        }[]
      }
      validate_crew_composition: { Args: { p_crew_id: string }; Returns: Json }
      validate_crew_deployment_composition: {
        Args: { p_crew_deployment_id: string }
        Returns: Json
      }
      validate_session_token: {
        Args: { p_token: string }
        Returns: {
          client_id: string
          error_code: string
          scope: string
          user_id: string
          valid: boolean
        }[]
      }
      verify_api_key: {
        Args: { api_key: string }
        Returns: {
          active: boolean
          client_id: string
          expired: boolean
          projet_id: string
        }[]
      }
    }
    Enums: {
      agent_modality:
        | "text"
        | "image_input"
        | "image_generation"
        | "document_analysis"
        | "audio_input"
        | "audio_output"
      app_role: "admin" | "user" | "apporteur_affaires" | "consultant_bpi"
      auth_mode: "email" | "telephone" | "google"
      categorie_ressource: "prompts" | "modeles" | "scripts" | "workflows"
      client_user_role:
        | "admin_client"
        | "utilisateur"
        | "referent_ia"
        | "finance"
      commission_status: "a_payer" | "payee" | "annulee"
      demande_statut:
        | "nouveau"
        | "en_contact"
        | "qualifie"
        | "refuse"
        | "converti"
      document_statut: "brouillon" | "valide" | "signe" | "archive"
      document_type:
        | "nda"
        | "subcontract"
        | "quote"
        | "invoice"
        | "support_contract"
        | "bpi_file"
        | "deposit_invoice"
      domaine_agent:
        | "prospection"
        | "relation_client"
        | "finance"
        | "contenu"
        | "logistique"
        | "rh"
        | "technique"
        | "support"
        | "administration"
        | "autre"
      etape_statut: "non_demarree" | "en_cours" | "terminee"
      feedback_type: "positif" | "negatif" | "suggestion"
      frequence_document: "unique" | "annuel" | "ponctuel"
      lead_status: "nouveau" | "contacte" | "qualifie" | "converti" | "perdu"
      niveau_complexite: "simple" | "intermediaire" | "avance"
      niveau_formation: "debutant" | "intermediaire" | "avance"
      partner_request_status: "en_attente" | "approuvee" | "refusee"
      partner_status: "en_attente" | "actif" | "suspendu" | "inactif"
      partner_type:
        | "apporteur_affaires"
        | "consultant_bpi"
        | "expert_ia"
        | "formateur"
      plan_type: "essentiel" | "pro" | "entreprise" | "sur_mesure"
      priorite: "basse" | "normale" | "haute"
      projet_statut: "en_preparation" | "en_cours" | "suspendu" | "termine"
      question_type:
        | "text"
        | "choice"
        | "file_request"
        | "confirmation"
        | "rating"
      suggestion_type: "performance" | "qualite" | "securite"
      taille_entreprise: "TPE" | "PME" | "ETI" | "grand_groupe"
      ticket_categorie: "bug" | "amelioration" | "question" | "formation"
      ticket_statut: "ouvert" | "en_cours" | "en_attente_client" | "resolu"
      tool_category:
        | "crm"
        | "email"
        | "website"
        | "social"
        | "ai"
        | "banking"
        | "erp"
        | "storage"
        | "communication"
        | "analytics"
        | "other"
      type_contenu: "video" | "pdf" | "article" | "replay"
      workflow_statut: "brouillon" | "en_test" | "production"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      agent_modality: [
        "text",
        "image_input",
        "image_generation",
        "document_analysis",
        "audio_input",
        "audio_output",
      ],
      app_role: ["admin", "user", "apporteur_affaires", "consultant_bpi"],
      auth_mode: ["email", "telephone", "google"],
      categorie_ressource: ["prompts", "modeles", "scripts", "workflows"],
      client_user_role: [
        "admin_client",
        "utilisateur",
        "referent_ia",
        "finance",
      ],
      commission_status: ["a_payer", "payee", "annulee"],
      demande_statut: [
        "nouveau",
        "en_contact",
        "qualifie",
        "refuse",
        "converti",
      ],
      document_statut: ["brouillon", "valide", "signe", "archive"],
      document_type: [
        "nda",
        "subcontract",
        "quote",
        "invoice",
        "support_contract",
        "bpi_file",
        "deposit_invoice",
      ],
      domaine_agent: [
        "prospection",
        "relation_client",
        "finance",
        "contenu",
        "logistique",
        "rh",
        "technique",
        "support",
        "administration",
        "autre",
      ],
      etape_statut: ["non_demarree", "en_cours", "terminee"],
      feedback_type: ["positif", "negatif", "suggestion"],
      frequence_document: ["unique", "annuel", "ponctuel"],
      lead_status: ["nouveau", "contacte", "qualifie", "converti", "perdu"],
      niveau_complexite: ["simple", "intermediaire", "avance"],
      niveau_formation: ["debutant", "intermediaire", "avance"],
      partner_request_status: ["en_attente", "approuvee", "refusee"],
      partner_status: ["en_attente", "actif", "suspendu", "inactif"],
      partner_type: [
        "apporteur_affaires",
        "consultant_bpi",
        "expert_ia",
        "formateur",
      ],
      plan_type: ["essentiel", "pro", "entreprise", "sur_mesure"],
      priorite: ["basse", "normale", "haute"],
      projet_statut: ["en_preparation", "en_cours", "suspendu", "termine"],
      question_type: [
        "text",
        "choice",
        "file_request",
        "confirmation",
        "rating",
      ],
      suggestion_type: ["performance", "qualite", "securite"],
      taille_entreprise: ["TPE", "PME", "ETI", "grand_groupe"],
      ticket_categorie: ["bug", "amelioration", "question", "formation"],
      ticket_statut: ["ouvert", "en_cours", "en_attente_client", "resolu"],
      tool_category: [
        "crm",
        "email",
        "website",
        "social",
        "ai",
        "banking",
        "erp",
        "storage",
        "communication",
        "analytics",
        "other",
      ],
      type_contenu: ["video", "pdf", "article", "replay"],
      workflow_statut: ["brouillon", "en_test", "production"],
    },
  },
} as const
