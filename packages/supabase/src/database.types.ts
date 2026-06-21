export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type AppRole = 'admin' | 'provider' | 'client';
export type ServiceRequestStatus =
  | 'aguardando'
  | 'aceito'
  | 'a_caminho'
  | 'em_andamento'
  | 'concluido'
  | 'cancelado';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string | null;
          full_name: string | null;
          avatar_url: string | null;
          role: AppRole;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          role?: AppRole;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          role?: AppRole;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      service_groups: {
        Row: {
          id: string;
          slug: string;
          label: string;
          icon_key: string | null;
          sort_order: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          label: string;
          icon_key?: string | null;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          label?: string;
          icon_key?: string | null;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      professions: {
        Row: {
          id: string;
          group_id: string;
          slug: string;
          name: string;
          description: string | null;
          icon_key: string | null;
          sort_order: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          slug: string;
          name: string;
          description?: string | null;
          icon_key?: string | null;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          group_id?: string;
          slug?: string;
          name?: string;
          description?: string | null;
          icon_key?: string | null;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      sub_services: {
        Row: {
          id: string;
          profession_id: string;
          slug: string;
          name: string;
          sort_order: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          profession_id: string;
          slug: string;
          name: string;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          profession_id?: string;
          slug?: string;
          name?: string;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      providers: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          phone: string | null;
          email: string | null;
          photo_url: string | null;
          bio: string | null;
          address: string | null;
          neighborhood: string | null;
          city: string | null;
          state: string | null;
          latitude: number | null;
          longitude: number | null;
          is_online: boolean;
          is_approved: boolean;
          is_blocked: boolean;
          rejection_reason: string | null;
          rating: number;
          total_reviews: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          phone?: string | null;
          email?: string | null;
          photo_url?: string | null;
          bio?: string | null;
          address?: string | null;
          neighborhood?: string | null;
          city?: string | null;
          state?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          is_online?: boolean;
          is_approved?: boolean;
          is_blocked?: boolean;
          rejection_reason?: string | null;
          rating?: number;
          total_reviews?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          phone?: string | null;
          email?: string | null;
          photo_url?: string | null;
          bio?: string | null;
          address?: string | null;
          neighborhood?: string | null;
          city?: string | null;
          state?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          is_online?: boolean;
          is_approved?: boolean;
          is_blocked?: boolean;
          rejection_reason?: string | null;
          rating?: number;
          total_reviews?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      provider_professions: {
        Row: { provider_id: string; profession_id: string };
        Insert: { provider_id: string; profession_id: string };
        Update: { provider_id?: string; profession_id?: string };
        Relationships: [];
      };
      provider_sub_services: {
        Row: { provider_id: string; sub_service_id: string };
        Insert: { provider_id: string; sub_service_id: string };
        Update: { provider_id?: string; sub_service_id?: string };
        Relationships: [];
      };
      clients: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          phone: string | null;
          photo_url: string | null;
          addresses: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          phone?: string | null;
          photo_url?: string | null;
          addresses?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          phone?: string | null;
          photo_url?: string | null;
          addresses?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      service_requests: {
        Row: {
          id: string;
          client_id: string;
          provider_id: string | null;
          profession_id: string;
          sub_service_id: string | null;
          status: ServiceRequestStatus;
          description: string | null;
          address: string | null;
          neighborhood: string | null;
          city: string | null;
          state: string | null;
          latitude: number | null;
          longitude: number | null;
          decline_reason: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          client_id: string;
          provider_id?: string | null;
          profession_id: string;
          sub_service_id?: string | null;
          status?: ServiceRequestStatus;
          description?: string | null;
          address?: string | null;
          neighborhood?: string | null;
          city?: string | null;
          state?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          decline_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          client_id?: string;
          provider_id?: string | null;
          profession_id?: string;
          sub_service_id?: string | null;
          status?: ServiceRequestStatus;
          description?: string | null;
          address?: string | null;
          neighborhood?: string | null;
          city?: string | null;
          state?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          decline_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'service_requests_profession_id_fkey';
            columns: ['profession_id'];
            isOneToOne: false;
            referencedRelation: 'professions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'service_requests_client_id_fkey';
            columns: ['client_id'];
            isOneToOne: false;
            referencedRelation: 'clients';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'service_requests_provider_id_fkey';
            columns: ['provider_id'];
            isOneToOne: false;
            referencedRelation: 'providers';
            referencedColumns: ['id'];
          },
        ];
      };
      chat_messages: {
        Row: {
          id: string;
          request_id: string;
          sender_id: string;
          sender_role: AppRole;
          sender_name: string | null;
          text: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          request_id: string;
          sender_id: string;
          sender_role: AppRole;
          sender_name?: string | null;
          text: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          request_id?: string;
          sender_id?: string;
          sender_role?: AppRole;
          sender_name?: string | null;
          text?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      cities: {
        Row: {
          id: string;
          name: string;
          state: string;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          state: string;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          state?: string;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      neighborhoods: {
        Row: {
          id: string;
          city_id: string;
          name: string;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          city_id: string;
          name: string;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          city_id?: string;
          name?: string;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      find_nearby_providers: {
        Args: {
          p_lat: number;
          p_lng: number;
          p_profession_id: string;
          p_sub_service_id?: string;
          p_radius_km?: number;
        };
        Returns: {
          id: string;
          name: string;
          photo_url: string | null;
          rating: number;
          total_reviews: number;
          latitude: number;
          longitude: number;
          distance_km: number;
          is_online: boolean;
        }[];
      };
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
    };
    Enums: {
      app_role: AppRole;
      service_request_status: ServiceRequestStatus;
    };
    CompositeTypes: Record<string, never>;
  };
}
