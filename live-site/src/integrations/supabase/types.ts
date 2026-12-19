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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      ai_trips: {
        Row: {
          created_at: string
          form_inputs: Json | null
          id: string
          title: string
          trip_data: Json
          user_id: string
        }
        Insert: {
          created_at?: string
          form_inputs?: Json | null
          id?: string
          title: string
          trip_data: Json
          user_id: string
        }
        Update: {
          created_at?: string
          form_inputs?: Json | null
          id?: string
          title?: string
          trip_data?: Json
          user_id?: string
        }
        Relationships: []
      }
      cbt_listings: {
        Row: {
          address: string | null
          category: string
          city: string
          country: string
          created_at: string
          description: string
          email: string | null
          email2: string | null
          id: string
          image: string | null
          name: string
          owner_id: string | null
          phone: string | null
          review_note: string
          reviewed_at: string | null
          status: string
          submitted_at: string | null
          tier: string
          updated_at: string
          website: string | null
        }
        Insert: {
          address?: string | null
          category?: string
          city?: string
          country: string
          created_at?: string
          description?: string
          email?: string | null
          email2?: string | null
          id?: string
          image?: string | null
          name: string
          owner_id?: string | null
          phone?: string | null
          review_note?: string
          reviewed_at?: string | null
          status?: string
          submitted_at?: string | null
          tier?: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          category?: string
          city?: string
          country?: string
          created_at?: string
          description?: string
          email?: string | null
          email2?: string | null
          id?: string
          image?: string | null
          name?: string
          owner_id?: string | null
          phone?: string | null
          review_note?: string
          reviewed_at?: string | null
          status?: string
          submitted_at?: string | null
          tier?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      company_pages: {
        Row: {
          about: string
          admin_hidden: boolean
          admin_note: string
          city: string
          country: string
          cover_url: string | null
          created_at: string
          is_public: boolean
          logo_url: string | null
          name: string
          owner_id: string
          public_email: string | null
          public_phone: string | null
          slug: string
          tagline: string
          updated_at: string
          website: string | null
        }
        Insert: {
          about?: string
          admin_hidden?: boolean
          admin_note?: string
          city?: string
          country?: string
          cover_url?: string | null
          created_at?: string
          is_public?: boolean
          logo_url?: string | null
          name: string
          owner_id: string
          public_email?: string | null
          public_phone?: string | null
          slug: string
          tagline?: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          about?: string
          admin_hidden?: boolean
          admin_note?: string
          city?: string
          country?: string
          cover_url?: string | null
          created_at?: string
          is_public?: boolean
          logo_url?: string | null
          name?: string
          owner_id?: string
          public_email?: string | null
          public_phone?: string | null
          slug?: string
          tagline?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      connections: {
        Row: {
          created_at: string
          id: string
          receiver_id: string
          requester_id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          receiver_id: string
          requester_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          receiver_id?: string
          requester_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "connections_receiver_id_fkey"
            columns: ["receiver_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "connections_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      consultancy_sessions: {
        Row: {
          client_user_id: string
          created_at: string
          currency: string
          id: string
          member_id: string
          notes: string | null
          paid_at: string | null
          payment_id: string | null
          payout_amount: number
          platform_fee: number
          preferred_date: string | null
          rate: number
          status: string
          updated_at: string
        }
        Insert: {
          client_user_id: string
          created_at?: string
          currency?: string
          id?: string
          member_id: string
          notes?: string | null
          paid_at?: string | null
          payment_id?: string | null
          payout_amount: number
          platform_fee?: number
          preferred_date?: string | null
          rate: number
          status?: string
          updated_at?: string
        }
        Update: {
          client_user_id?: string
          created_at?: string
          currency?: string
          id?: string
          member_id?: string
          notes?: string | null
          paid_at?: string | null
          payment_id?: string | null
          payout_amount?: number
          platform_fee?: number
          preferred_date?: string | null
          rate?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "consultancy_sessions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      consultant_payout_preferences: {
        Row: {
          created_at: string
          default_currency: string
          default_method: string
          eft_details: Json
          id: string
          member_id: string
          payfast_details: Json
          paypal_details: Json
          updated_at: string
        }
        Insert: {
          created_at?: string
          default_currency?: string
          default_method?: string
          eft_details?: Json
          id?: string
          member_id: string
          payfast_details?: Json
          paypal_details?: Json
          updated_at?: string
        }
        Update: {
          created_at?: string
          default_currency?: string
          default_method?: string
          eft_details?: Json
          id?: string
          member_id?: string
          payfast_details?: Json
          paypal_details?: Json
          updated_at?: string
        }
        Relationships: []
      }
      consultant_wallets: {
        Row: {
          available_balance: number
          created_at: string
          currency: string
          id: string
          lifetime_earnings: number
          lifetime_fees: number
          lifetime_withdrawn: number
          member_id: string
          pending_balance: number
          updated_at: string
        }
        Insert: {
          available_balance?: number
          created_at?: string
          currency?: string
          id?: string
          lifetime_earnings?: number
          lifetime_fees?: number
          lifetime_withdrawn?: number
          member_id: string
          pending_balance?: number
          updated_at?: string
        }
        Update: {
          available_balance?: number
          created_at?: string
          currency?: string
          id?: string
          lifetime_earnings?: number
          lifetime_fees?: number
          lifetime_withdrawn?: number
          member_id?: string
          pending_balance?: number
          updated_at?: string
        }
        Relationships: []
      }
      eft_payments: {
        Row: {
          admin_notes: string | null
          amount: number
          consultancy_session_id: string | null
          created_at: string
          currency: string
          id: string
          member_id: string
          package_type: string
          proof_url: string | null
          reference: string
          slots: Json | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          admin_notes?: string | null
          amount?: number
          consultancy_session_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          member_id: string
          package_type?: string
          proof_url?: string | null
          reference: string
          slots?: Json | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          amount?: number
          consultancy_session_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          member_id?: string
          package_type?: string
          proof_url?: string | null
          reference?: string
          slots?: Json | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "eft_payments_consultancy_session_id_fkey"
            columns: ["consultancy_session_id"]
            isOneToOne: false
            referencedRelation: "consultancy_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eft_payments_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_ratings: {
        Row: {
          created_at: string
          id: string
          member_id: string
          rating: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          member_id: string
          rating: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          member_id?: string
          rating?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_ratings_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_subscriptions: {
        Row: {
          amount_paid: number
          created_at: string
          currency: string
          expires_at: string
          id: string
          member_id: string
          package_id: string | null
          payment_id: string | null
          plan: string | null
          starts_at: string
          status: string
          user_id: string
        }
        Insert: {
          amount_paid?: number
          created_at?: string
          currency?: string
          expires_at?: string
          id?: string
          member_id: string
          package_id?: string | null
          payment_id?: string | null
          plan?: string | null
          starts_at?: string
          status?: string
          user_id: string
        }
        Update: {
          amount_paid?: number
          created_at?: string
          currency?: string
          expires_at?: string
          id?: string
          member_id?: string
          package_id?: string | null
          payment_id?: string | null
          plan?: string | null
          starts_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_subscriptions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_subscriptions_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "subscription_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          avatar_url: string | null
          category_consent: boolean
          category_consent_at: string | null
          cities_visited: string[]
          classifications: string[] | null
          consultancy_available: boolean
          consultancy_currency: string
          consultancy_description: string | null
          consultancy_rate: number | null
          consultancy_type: string
          contact_email: string | null
          contact_phone: string | null
          countries_visited: string[] | null
          created_at: string
          current_country: string | null
          description: string | null
          full_name: string
          id: string
          languages: string[]
          profile_category: string
          status: string
          trip_count: number | null
          updated_at: string
          user_id: string
          website: string | null
          whatsapp_number: string | null
        }
        Insert: {
          avatar_url?: string | null
          category_consent?: boolean
          category_consent_at?: string | null
          cities_visited?: string[]
          classifications?: string[] | null
          consultancy_available?: boolean
          consultancy_currency?: string
          consultancy_description?: string | null
          consultancy_rate?: number | null
          consultancy_type?: string
          contact_email?: string | null
          contact_phone?: string | null
          countries_visited?: string[] | null
          created_at?: string
          current_country?: string | null
          description?: string | null
          full_name: string
          id?: string
          languages?: string[]
          profile_category?: string
          status?: string
          trip_count?: number | null
          updated_at?: string
          user_id: string
          website?: string | null
          whatsapp_number?: string | null
        }
        Update: {
          avatar_url?: string | null
          category_consent?: boolean
          category_consent_at?: string | null
          cities_visited?: string[]
          classifications?: string[] | null
          consultancy_available?: boolean
          consultancy_currency?: string
          consultancy_description?: string | null
          consultancy_rate?: number | null
          consultancy_type?: string
          contact_email?: string | null
          contact_phone?: string | null
          countries_visited?: string[] | null
          created_at?: string
          current_country?: string | null
          description?: string | null
          full_name?: string
          id?: string
          languages?: string[]
          profile_category?: string
          status?: string
          trip_count?: number | null
          updated_at?: string
          user_id?: string
          website?: string | null
          whatsapp_number?: string | null
        }
        Relationships: []
      }
      payment_settings: {
        Row: {
          created_at: string
          id: string
          setting_key: string
          setting_value: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          setting_key: string
          setting_value?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          setting_key?: string
          setting_value?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      priority_subscriptions: {
        Row: {
          amount_paid: number
          classifications: string[]
          countries: string[]
          created_at: string
          currency: string
          expires_at: string
          id: string
          member_id: string
          payment_id: string | null
          payment_status: string
          starts_at: string
        }
        Insert: {
          amount_paid?: number
          classifications?: string[]
          countries?: string[]
          created_at?: string
          currency?: string
          expires_at?: string
          id?: string
          member_id: string
          payment_id?: string | null
          payment_status?: string
          starts_at?: string
        }
        Update: {
          amount_paid?: number
          classifications?: string[]
          countries?: string[]
          created_at?: string
          currency?: string
          expires_at?: string
          id?: string
          member_id?: string
          payment_id?: string | null
          payment_status?: string
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "priority_subscriptions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      private_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          read: boolean
          receiver_id: string
          sender_id: string
          trip_id: string | null
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          read?: boolean
          receiver_id: string
          sender_id: string
          trip_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          read?: boolean
          receiver_id?: string
          sender_id?: string
          trip_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "private_messages_receiver_id_fkey"
            columns: ["receiver_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "private_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "private_messages_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      search_history: {
        Row: {
          created_at: string
          filters: Json | null
          id: string
          search_query: string | null
          search_type: string
          trip_id: string | null
          trip_title: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          filters?: Json | null
          id?: string
          search_query?: string | null
          search_type?: string
          trip_id?: string | null
          trip_title?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          filters?: Json | null
          id?: string
          search_query?: string | null
          search_type?: string
          trip_id?: string | null
          trip_title?: string | null
          user_id?: string
        }
        Relationships: []
      }
      serp_cache: {
        Row: {
          cache_key: string
          created_at: string
          expires_at: string
          hit_count: number
          hits: Json
          query: string
          source: string
          updated_at: string
        }
        Insert: {
          cache_key: string
          created_at?: string
          expires_at: string
          hit_count?: number
          hits?: Json
          query: string
          source?: string
          updated_at?: string
        }
        Update: {
          cache_key?: string
          created_at?: string
          expires_at?: string
          hit_count?: number
          hits?: Json
          query?: string
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      subscription_packages: {
        Row: {
          created_at: string
          currency: string
          description: string | null
          duration_days: number
          features: Json | null
          id: string
          is_active: boolean
          name: string
          package_type: string
          price: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          currency?: string
          description?: string | null
          duration_days?: number
          features?: Json | null
          id?: string
          is_active?: boolean
          name: string
          package_type?: string
          price?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          description?: string | null
          duration_days?: number
          features?: Json | null
          id?: string
          is_active?: boolean
          name?: string
          package_type?: string
          price?: number
          updated_at?: string
        }
        Relationships: []
      }
      trip_bookmarks: {
        Row: {
          created_at: string
          id: string
          trip_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          trip_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          trip_id?: string
          user_id?: string
        }
        Relationships: []
      }
      trip_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          trip_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          trip_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          trip_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      trip_gallery: {
        Row: {
          caption: string | null
          created_at: string
          id: string
          latitude: number | null
          location: string | null
          longitude: number | null
          photo_url: string
          sort_order: number
          trip_id: string | null
          user_id: string
        }
        Insert: {
          caption?: string | null
          created_at?: string
          id?: string
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          photo_url: string
          sort_order?: number
          trip_id?: string | null
          user_id: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: string
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          photo_url?: string
          sort_order?: number
          trip_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      trip_likes: {
        Row: {
          created_at: string
          id: string
          trip_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          trip_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          trip_id?: string
          user_id?: string
        }
        Relationships: []
      }
      trip_ratings: {
        Row: {
          created_at: string
          id: string
          rating: number
          trip_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          rating: number
          trip_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          rating?: number
          trip_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      trip_reviews: {
        Row: {
          content: string
          created_at: string
          id: string
          rating: number
          title: string
          trip_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          rating?: number
          title: string
          trip_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          rating?: number
          title?: string
          trip_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      trips: {
        Row: {
          classifications: string[]
          countries: string[]
          created_at: string
          description: string | null
          difficulty: number | null
          end_date: string | null
          id: string
          is_public: boolean
          is_organised: boolean
          organised_info: string | null
          itinerary: Json | null
          locations: string[]
          member_id: string | null
          start_date: string | null
          status: string
          title: string
          total_cost: number | null
          total_days: number | null
          transport: string[]
          updated_at: string
          user_id: string
        }
        Insert: {
          classifications?: string[]
          countries?: string[]
          created_at?: string
          description?: string | null
          difficulty?: number | null
          end_date?: string | null
          id?: string
          is_public?: boolean
          is_organised?: boolean
          organised_info?: string | null
          itinerary?: Json | null
          locations?: string[]
          member_id?: string | null
          start_date?: string | null
          status?: string
          title: string
          total_cost?: number | null
          total_days?: number | null
          transport?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          classifications?: string[]
          countries?: string[]
          created_at?: string
          description?: string | null
          difficulty?: number | null
          end_date?: string | null
          id?: string
          is_public?: boolean
          is_organised?: boolean
          organised_info?: string | null
          itinerary?: Json | null
          locations?: string[]
          member_id?: string | null
          start_date?: string | null
          status?: string
          title?: string
          total_cost?: number | null
          total_days?: number | null
          transport?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trips_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wallet_transactions: {
        Row: {
          amount: number
          balance_after: number
          consultancy_session_id: string | null
          created_at: string
          currency: string
          id: string
          member_id: string
          notes: string | null
          status: string
          type: string
          wallet_id: string
          withdrawal_id: string | null
        }
        Insert: {
          amount: number
          balance_after: number
          consultancy_session_id?: string | null
          created_at?: string
          currency: string
          id?: string
          member_id: string
          notes?: string | null
          status?: string
          type: string
          wallet_id: string
          withdrawal_id?: string | null
        }
        Update: {
          amount?: number
          balance_after?: number
          consultancy_session_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          member_id?: string
          notes?: string | null
          status?: string
          type?: string
          wallet_id?: string
          withdrawal_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "consultant_wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      withdrawal_requests: {
        Row: {
          admin_notes: string | null
          amount: number
          created_at: string
          currency: string
          id: string
          member_id: string
          method: string
          paid_at: string | null
          payment_reference: string | null
          payout_details: Json
          processed_at: string | null
          processed_by: string | null
          rejection_reason: string | null
          status: string
          updated_at: string
          wallet_id: string
        }
        Insert: {
          admin_notes?: string | null
          amount: number
          created_at?: string
          currency?: string
          id?: string
          member_id: string
          method?: string
          paid_at?: string | null
          payment_reference?: string | null
          payout_details?: Json
          processed_at?: string | null
          processed_by?: string | null
          rejection_reason?: string | null
          status?: string
          updated_at?: string
          wallet_id: string
        }
        Update: {
          admin_notes?: string | null
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          member_id?: string
          method?: string
          paid_at?: string | null
          payment_reference?: string | null
          payout_details?: Json
          processed_at?: string | null
          processed_by?: string | null
          rejection_reason?: string | null
          status?: string
          updated_at?: string
          wallet_id?: string
        }
        Relationships: []
      }
      withdrawal_settings: {
        Row: {
          created_at: string
          id: string
          setting_key: string
          setting_value: Json
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          setting_key: string
          setting_value?: Json
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          setting_key?: string
          setting_value?: Json
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      ad_daily_stats: {
        Row: {
          campaign_id: string
          clicks: number
          day: string
          impressions: number
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          clicks?: number
          day: string
          impressions?: number
        }
        Update: {
          campaign_id?: string
          clicks?: number
          day?: string
          impressions?: number
        }
        Relationships: [
          {
            foreignKeyName: "ad_daily_stats_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_packages: {
        Row: {
          active: boolean
          annual_cents: number
          cpc_cents: number
          created_at: string
          description: string
          features: string[]
          format: string
          id: string
          monthly_cents: number
          name: string
          placements: string[]
          slug: string
          sort: number
          tier: string
          weekly_cents: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          annual_cents: number
          cpc_cents: number
          created_at?: string
          description?: string
          features?: string[]
          format: string
          id?: string
          monthly_cents: number
          name: string
          placements?: string[]
          slug: string
          sort?: number
          tier: string
          weekly_cents: number
        }
        Update: {
          active?: boolean
          annual_cents?: number
          cpc_cents?: number
          created_at?: string
          description?: string
          features?: string[]
          format?: string
          id?: string
          monthly_cents?: number
          name?: string
          placements?: string[]
          slug?: string
          sort?: number
          tier?: string
          weekly_cents?: number
        }
        Relationships: []
      }
      ad_payments: {
        Row: {
          amount_cents: number
          billing_model: Database["public"]["Enums"]["billing_model"]
          campaign_id: string
          created_at: string
          currency: string
          description: string
          id: string
          invoice_number: number
          kind: string
          period_end: string | null
          period_start: string | null
          provider: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          billing_model: Database["public"]["Enums"]["billing_model"]
          campaign_id: string
          created_at?: string
          currency?: string
          description?: string
          id?: string
          invoice_number?: never
          kind: string
          period_end?: string | null
          period_start?: string | null
          provider?: string
          status: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          billing_model?: Database["public"]["Enums"]["billing_model"]
          campaign_id?: string
          created_at?: string
          currency?: string
          description?: string
          id?: string
          invoice_number?: never
          kind?: string
          period_end?: string | null
          period_start?: string | null
          provider?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ad_payments_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_placements: {
        Row: {
          active: boolean
          description: string
          format: string
          key: string
          max_slots: number
          name: string
          sections: string[]
          sort: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          description?: string
          format: string
          key: string
          max_slots?: number
          name: string
          sections?: string[]
          sort?: number
        }
        Update: {
          active?: boolean
          description?: string
          format?: string
          key?: string
          max_slots?: number
          name?: string
          sections?: string[]
          sort?: number
        }
        Relationships: []
      }
      ad_settings: {
        Row: {
          currency: string
          id: number
          renewal_notice_days: number
          test_payments_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          currency?: string
          id?: number
          renewal_notice_days?: number
          test_payments_enabled?: boolean
        }
        Update: {
          currency?: string
          id?: number
          renewal_notice_days?: number
          test_payments_enabled?: boolean
        }
        Relationships: []
      }
      advertisers: {
        Row: {
          category: string
          company_name: string
          contact_email: string
          country: string
          created_at: string
          description: string
          id: string
          logo_url: string | null
          phone: string
          user_id: string
          website: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          company_name: string
          contact_email?: string
          country?: string
          created_at?: string
          description?: string
          id?: string
          logo_url?: string | null
          phone?: string
          user_id: string
          website?: string
        }
        Update: {
          category?: string
          company_name?: string
          contact_email?: string
          country?: string
          created_at?: string
          description?: string
          id?: string
          logo_url?: string | null
          phone?: string
          user_id?: string
          website?: string
        }
        Relationships: []
      }
      campaigns: {
        Row: {
          admin_note: string
          advertiser_id: string
          auto_renew: boolean
          billing_model: Database["public"]["Enums"]["billing_model"]
          body: string
          click_budget: number
          clicks: number
          clicks_used: number
          created_at: string
          cta_label: string
          destination: string
          ends_at: string | null
          id: string
          image_url: string | null
          impressions: number
          link_url: string
          package_id: string
          placement_key: string
          starts_at: string | null
          status: Database["public"]["Enums"]["campaign_status"]
          title: string
          user_id: string
          weeks: number
        }
        ComputedFields: never
        Insert: {
          admin_note?: string
          advertiser_id: string
          auto_renew?: boolean
          billing_model?: Database["public"]["Enums"]["billing_model"]
          body?: string
          click_budget?: number
          clicks?: number
          clicks_used?: number
          created_at?: string
          cta_label?: string
          destination?: string
          ends_at?: string | null
          id?: string
          image_url?: string | null
          impressions?: number
          link_url: string
          package_id: string
          placement_key: string
          starts_at?: string | null
          status?: Database["public"]["Enums"]["campaign_status"]
          title: string
          user_id: string
          weeks?: number
        }
        Update: {
          admin_note?: string
          advertiser_id?: string
          auto_renew?: boolean
          billing_model?: Database["public"]["Enums"]["billing_model"]
          body?: string
          click_budget?: number
          clicks?: number
          clicks_used?: number
          created_at?: string
          cta_label?: string
          destination?: string
          ends_at?: string | null
          id?: string
          image_url?: string | null
          impressions?: number
          link_url?: string
          package_id?: string
          placement_key?: string
          starts_at?: string | null
          status?: Database["public"]["Enums"]["campaign_status"]
          title?: string
          user_id?: string
          weeks?: number
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_advertiser_id_fkey"
            columns: ["advertiser_id"]
            isOneToOne: false
            referencedRelation: "advertisers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "ad_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_placement_key_fkey"
            columns: ["placement_key"]
            isOneToOne: false
            referencedRelation: "ad_placements"
            referencedColumns: ["key"]
          },
        ]
      }
      certification_applications: {
        Row: {
          applicant_id: string
          certification_level: string
          classification_percent: number
          classification_scores: NonNullable<Json>
          created_at: string
          eligible: boolean
          evidence_notes: string
          id: string
          organisation_id: string
          overall_percent: number
          partner_mechanisms: NonNullable<Json>
          partner_scores: NonNullable<Json>
          principle_scores: NonNullable<Json>
          rating_percent: number
          rating_scores: NonNullable<Json>
          review_notes: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_at: string
          track: string
          valid_until: string | null
          validity_years: number | null
        }
        ComputedFields: never
        Insert: {
          applicant_id: string
          certification_level?: string
          classification_percent?: number
          classification_scores?: NonNullable<Json>
          created_at?: string
          eligible?: boolean
          evidence_notes: string
          id?: string
          organisation_id: string
          overall_percent?: number
          partner_mechanisms?: NonNullable<Json>
          partner_scores?: NonNullable<Json>
          principle_scores?: NonNullable<Json>
          rating_percent?: number
          rating_scores?: NonNullable<Json>
          review_notes?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string
          track: string
          valid_until?: string | null
          validity_years?: number | null
        }
        Update: {
          applicant_id?: string
          certification_level?: string
          classification_percent?: number
          classification_scores?: NonNullable<Json>
          created_at?: string
          eligible?: boolean
          evidence_notes?: string
          id?: string
          organisation_id?: string
          overall_percent?: number
          partner_mechanisms?: NonNullable<Json>
          partner_scores?: NonNullable<Json>
          principle_scores?: NonNullable<Json>
          rating_percent?: number
          rating_scores?: NonNullable<Json>
          review_notes?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string
          track?: string
          valid_until?: string | null
          validity_years?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "certification_applications_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certification_applications_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certification_applications_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      commercial_enquiries: {
        Row: {
          contact_email: string
          contact_name: string
          created_at: string
          details: string
          id: string
          kind: string
          organisation: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contact_email: string
          contact_name: string
          created_at?: string
          details: string
          id?: string
          kind: string
          organisation?: string
          status?: string
          user_id: string
        }
        Update: {
          contact_email?: string
          contact_name?: string
          created_at?: string
          details?: string
          id?: string
          kind?: string
          organisation?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "commercial_enquiries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_interests: {
        Row: {
          created_at: string
          event_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_interests_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          country: string
          created_at: string
          creator_id: string
          creator_name: string
          description: string
          ends_at: string | null
          event_type: string
          external_url: string
          featured_until: string | null
          id: string
          location: string
          online: boolean
          organisation_id: string | null
          starts_at: string
          status: string
          title: string
          venue: string
        }
        ComputedFields: never
        Insert: {
          country?: string
          created_at?: string
          creator_id: string
          creator_name: string
          description: string
          ends_at?: string | null
          event_type: string
          external_url?: string
          featured_until?: string | null
          id?: string
          location?: string
          online?: boolean
          organisation_id?: string | null
          starts_at: string
          status?: string
          title: string
          venue?: string
        }
        Update: {
          country?: string
          created_at?: string
          creator_id?: string
          creator_name?: string
          description?: string
          ends_at?: string | null
          event_type?: string
          external_url?: string
          featured_until?: string | null
          id?: string
          location?: string
          online?: boolean
          organisation_id?: string | null
          starts_at?: string
          status?: string
          title?: string
          venue?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      expressions_of_interest: {
        Row: {
          created_at: string
          note: string
          opportunity_id: string
          responded_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          note: string
          opportunity_id: string
          responded_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          note?: string
          opportunity_id?: string
          responded_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expressions_of_interest_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expressions_of_interest_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_completions: {
        Row: {
          completed_at: string
          module_slug: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          module_slug: string
          user_id: string
        }
        Update: {
          completed_at?: string
          module_slug?: string
          user_id?: string
        }
        Relationships: []
      }
      membership_plans: {
        Row: {
          active: boolean
          audience: string
          code: string
          currency: string
          features: string[]
          interval: string
          name: string
          price_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          audience: string
          code: string
          currency?: string
          features?: string[]
          interval?: string
          name: string
          price_cents: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          audience?: string
          code?: string
          currency?: string
          features?: string[]
          interval?: string
          name?: string
          price_cents?: number
          updated_at?: string
        }
        Relationships: []
      }
      newsletter_preferences: {
        Row: {
          frequency: string
          topics: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          frequency?: string
          topics?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          frequency?: string
          topics?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      opportunities: {
        Row: {
          country: string
          created_at: string
          custom_mechanisms: NonNullable<Json>
          description: string
          featured_until: string | null
          id: string
          location: string
          mechanism: string
          owner_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          country: string
          created_at?: string
          custom_mechanisms?: NonNullable<Json>
          description: string
          featured_until?: string | null
          id?: string
          location?: string
          mechanism: string
          owner_id: string
          title: string
        }
        Update: {
          country?: string
          created_at?: string
          custom_mechanisms?: NonNullable<Json>
          description?: string
          featured_until?: string | null
          id?: string
          location?: string
          mechanism?: string
          owner_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunities_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organisation_follows: {
        Row: {
          created_at: string
          organisation_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          organisation_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          organisation_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisation_follows_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      organisations: {
        Row: {
          benefit_sharing: string
          capacity: string
          category: string
          certifications: string
          community_benefit: string
          community_name: string
          community_ownership_percent: number | null
          company_size: string
          consent_process: string
          contact_email: string
          contact_name: string
          country: string
          created_at: string
          cultural_safeguards: string
          decision_authority: string
          description: string
          environmental_practices: string
          evidence_links: string[]
          fair_employment: string
          founded_year: string
          gcbtas_tier: string
          id: string
          kind: string
          languages: string[]
          legal_name: string
          local_procurement: string
          location: string
          markets: string[]
          name: string
          owner_id: string
          ownership: string
          ownership_model: string
          partner_commitment: string
          partnership_goals: string
          phone: string
          premium_until: string | null
          published: boolean
          registration_number: string
          services: string[]
          verification_notes: string
          verification_status: string
          verified_at: string | null
          website: string
        }
        ComputedFields: never
        Insert: {
          benefit_sharing?: string
          capacity?: string
          category: string
          certifications?: string
          community_benefit?: string
          community_name?: string
          community_ownership_percent?: number | null
          company_size?: string
          consent_process?: string
          contact_email?: string
          contact_name?: string
          country: string
          created_at?: string
          cultural_safeguards?: string
          decision_authority?: string
          description?: string
          environmental_practices?: string
          evidence_links?: string[]
          fair_employment?: string
          founded_year?: string
          gcbtas_tier?: string
          id?: string
          kind: string
          languages?: string[]
          legal_name?: string
          local_procurement?: string
          location?: string
          markets?: string[]
          name: string
          owner_id: string
          ownership?: string
          ownership_model?: string
          partner_commitment?: string
          partnership_goals?: string
          phone?: string
          premium_until?: string | null
          published?: boolean
          registration_number?: string
          services?: string[]
          verification_notes?: string
          verification_status?: string
          verified_at?: string | null
          website?: string
        }
        Update: {
          benefit_sharing?: string
          capacity?: string
          category?: string
          certifications?: string
          community_benefit?: string
          community_name?: string
          community_ownership_percent?: number | null
          company_size?: string
          consent_process?: string
          contact_email?: string
          contact_name?: string
          country?: string
          created_at?: string
          cultural_safeguards?: string
          decision_authority?: string
          description?: string
          environmental_practices?: string
          evidence_links?: string[]
          fair_employment?: string
          founded_year?: string
          gcbtas_tier?: string
          id?: string
          kind?: string
          languages?: string[]
          legal_name?: string
          local_procurement?: string
          location?: string
          markets?: string[]
          name?: string
          owner_id?: string
          ownership?: string
          ownership_model?: string
          partner_commitment?: string
          partnership_goals?: string
          phone?: string
          premium_until?: string | null
          published?: boolean
          registration_number?: string
          services?: string[]
          verification_notes?: string
          verification_status?: string
          verified_at?: string | null
          website?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisations_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      partnership_agreements: {
        Row: {
          activated_at: string | null
          community_autonomy: boolean
          counterpart_confirmed: boolean
          counterpart_id: string
          created_at: string
          ends_on: string | null
          financial_arrangements: string
          id: string
          nonexclusive: boolean
          opportunity_id: string
          owner_confirmed: boolean
          owner_id: string
          responsibilities: string
          starts_on: string | null
          status: string
          terminated_at: string | null
          title: string
          updated_at: string
          voluntary: boolean
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          community_autonomy?: boolean
          counterpart_confirmed?: boolean
          counterpart_id: string
          created_at?: string
          ends_on?: string | null
          financial_arrangements?: string
          id?: string
          nonexclusive?: boolean
          opportunity_id: string
          owner_confirmed?: boolean
          owner_id: string
          responsibilities?: string
          starts_on?: string | null
          status?: string
          terminated_at?: string | null
          title: string
          updated_at?: string
          voluntary?: boolean
        }
        Update: {
          activated_at?: string | null
          community_autonomy?: boolean
          counterpart_confirmed?: boolean
          counterpart_id?: string
          created_at?: string
          ends_on?: string | null
          financial_arrangements?: string
          id?: string
          nonexclusive?: boolean
          opportunity_id?: string
          owner_confirmed?: boolean
          owner_id?: string
          responsibilities?: string
          starts_on?: string | null
          status?: string
          terminated_at?: string | null
          title?: string
          updated_at?: string
          voluntary?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "partnership_agreements_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      partnership_assessments: {
        Row: {
          agreement_id: string
          assessor_id: string
          created_at: string
          reason: string
          scores: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agreement_id: string
          assessor_id: string
          created_at?: string
          reason: string
          scores: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          agreement_id?: string
          assessor_id?: string
          created_at?: string
          reason?: string
          scores?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "partnership_assessments_agreement_id_fkey"
            columns: ["agreement_id"]
            isOneToOne: false
            referencedRelation: "partnership_agreements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partnership_assessments_assessor_id_fkey"
            columns: ["assessor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      partnership_disputes: {
        Row: {
          admin_notes: string
          agreement_id: string
          created_at: string
          description: string
          id: string
          reporter_id: string
          resolved_at: string | null
          status: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string
          agreement_id: string
          created_at?: string
          description: string
          id?: string
          reporter_id: string
          resolved_at?: string | null
          status?: string
          subject: string
        }
        Update: {
          admin_notes?: string
          agreement_id?: string
          created_at?: string
          description?: string
          id?: string
          reporter_id?: string
          resolved_at?: string | null
          status?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "partnership_disputes_agreement_id_fkey"
            columns: ["agreement_id"]
            isOneToOne: false
            referencedRelation: "partnership_agreements"
            referencedColumns: ["id"]
          },
        ]
      }
      post_comments: {
        Row: {
          author_id: string
          author_name: string
          body: string
          created_at: string
          id: string
          post_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          author_name: string
          body: string
          created_at?: string
          id?: string
          post_id: string
          status?: string
        }
        Update: {
          author_id?: string
          author_name?: string
          body?: string
          created_at?: string
          id?: string
          post_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_reactions: {
        Row: {
          created_at: string
          post_id: string
          reaction: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          reaction?: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          reaction?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          author_id: string
          author_name: string
          body: string
          country: string
          created_at: string
          id: string
          kind: string
          location: string
          moderated_at: string | null
          moderated_by: string | null
          organisation_id: string | null
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          author_name: string
          body: string
          country?: string
          created_at?: string
          id?: string
          kind: string
          location?: string
          moderated_at?: string | null
          moderated_by?: string | null
          organisation_id?: string | null
          status?: string
          title: string
        }
        Update: {
          author_id?: string
          author_name?: string
          body?: string
          country?: string
          created_at?: string
          id?: string
          kind?: string
          location?: string
          moderated_at?: string | null
          moderated_by?: string | null
          organisation_id?: string | null
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      privacy_requests: {
        Row: {
          created_at: string
          details: string
          id: string
          kind: string
          responded_at: string | null
          response: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details: string
          id?: string
          kind: string
          responded_at?: string | null
          response?: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          details?: string
          id?: string
          kind?: string
          responded_at?: string | null
          response?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "privacy_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          adult_confirmed: boolean
          bio: string
          country: string
          created_at: string
          directory_published: boolean
          display_name: string
          id: string
          interests: string[]
          languages: string[]
          location: string
          marketing_consent_at: string | null
          privacy_accepted_at: string | null
          privacy_version: string
          travel_style: string
          website: string
        }
        ComputedFields: never
        Insert: {
          adult_confirmed?: boolean
          bio?: string
          country?: string
          created_at?: string
          directory_published?: boolean
          display_name?: string
          id: string
          interests?: string[]
          languages?: string[]
          location?: string
          marketing_consent_at?: string | null
          privacy_accepted_at?: string | null
          privacy_version?: string
          travel_style?: string
          website?: string
        }
        Update: {
          adult_confirmed?: boolean
          bio?: string
          country?: string
          created_at?: string
          directory_published?: boolean
          display_name?: string
          id?: string
          interests?: string[]
          languages?: string[]
          location?: string
          marketing_consent_at?: string | null
          privacy_accepted_at?: string | null
          privacy_version?: string
          travel_style?: string
          website?: string
        }
        Relationships: []
      }
      saved_organisations: {
        Row: {
          organisation_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          organisation_id: string
          user_id: string
        }
        Update: {
          organisation_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_organisations_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_organisations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          created_at: string
          current_period_end: string | null
          id: string
          plan_code: string
          provider: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_period_end?: string | null
          id?: string
          plan_code: string
          provider?: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_period_end?: string | null
          id?: string
          plan_code?: string
          provider?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_code_fkey"
            columns: ["plan_code"]
            isOneToOne: false
            referencedRelation: "membership_plans"
            referencedColumns: ["code"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      ad_price_cents: {
        Args: {
          p_clicks?: number
          p_model: Database["public"]["Enums"]["billing_model"]
          p_package: string
          p_weeks?: number
        }
        Returns: number
      }
      admin_set_campaign_status: {
        Args: {
          p_campaign: string
          p_note?: string
          p_status: Database["public"]["Enums"]["campaign_status"]
        }
        Returns: undefined
      }
      assess_partnership: {
        Args: { _agreement_id: string; _reason: string; _scores: Json }
        Returns: undefined
      }
      calculate_cbt_certification: {
        Args: { _classification: Json; _principles: Json; _rating: Json }
        Returns: {
          certification_level: string
          classification_percent: number
          critical_failures: string[]
          eligible: boolean
          overall_percent: number
          rating_percent: number
        }[]
      }
      checkout_campaign: {
        Args: { p_campaign: string; p_clicks?: number; p_kind?: string }
        Returns: {
          amount_cents: number
          billing_model: Database["public"]["Enums"]["billing_model"]
          campaign_id: string
          created_at: string
          currency: string
          description: string
          id: string
          invoice_number: number
          kind: string
          period_end: string | null
          period_start: string | null
          provider: string
          status: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "ad_payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      choose_membership: { Args: { member_type: string }; Returns: undefined }
      confirm_partnership_agreement: {
        Args: { _id: string }
        Returns: undefined
      }
      delete_my_account_data: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      get_live_ads: {
        Args: { p_limit?: number; p_section: string }
        Returns: {
          body: string
          category: string
          company_name: string
          cta_label: string
          destination: string
          format: string
          id: string
          image_url: string
          link_url: string
          logo_url: string
          placement_key: string
          tier: string
          title: string
        }[]
      }
      get_public_individual_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          bio: string
          country: string
          display_name: string
          id: string
          interests: string[]
          languages: string[]
          location: string
          travel_style: string
          website: string
        }[]
      }
      get_public_organisation_directory_v2: {
        Args: Record<PropertyKey, never>
        Returns: {
          benefit_sharing: string
          capacity: string
          category: string
          certification_level: string
          certification_score: number
          certification_track: string
          certification_valid_until: string
          community_name: string
          community_ownership_percent: number
          company_size: string
          consent_process: string
          country: string
          cultural_safeguards: string
          decision_authority: string
          description: string
          environmental_practices: string
          fair_employment: string
          gcbtas_tier: string
          id: string
          kind: string
          languages: string[]
          local_procurement: string
          location: string
          markets: string[]
          name: string
          ownership: string
          ownership_model: string
          partner_commitment: string
          partnership_goals: string
          premium_listing: boolean
          services: string[]
          verification_status: string
          verified_at: string
          website: string
        }[]
      }
      get_public_post_reaction_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          post_id: string
          reaction_count: number
        }[]
      }
      owner_has_published_org: { Args: { _owner: string }; Returns: boolean }
      record_ad_event: {
        Args: { p_campaign: string; p_kind: string }
        Returns: undefined
      }
      respond_to_partnership_interest: {
        Args: {
          _counterpart_id: string
          _opportunity_id: string
          _status: string
        }
        Returns: string
      }
      review_certification_application: {
        Args: {
          _id: string
          _notes: string
          _status: string
          _validity_years: number
        }
        Returns: undefined
      }
      save_partnership_agreement: {
        Args: {
          _ends_on: string
          _financial_arrangements: string
          _id: string
          _responsibilities: string
          _starts_on: string
        }
        Returns: undefined
      }
      set_organisation_follow: {
        Args: { _follow: boolean; _organisation_id: string }
        Returns: undefined
      }
      submit_certification_application: {
        Args: {
          _classification: Json
          _evidence_notes: string
          _organisation_id: string
          _partner: Json
          _principles: Json
          _rating: Json
          _track: string
        }
        Returns: string
      }
      submit_partner_mechanism_certification: {
        Args: {
          _evidence_notes: string
          _mechanisms: Json
          _organisation_id: string
        }
        Returns: string
      }
      terminate_partnership_agreement: {
        Args: { _id: string }
        Returns: undefined
      }
      valid_gcbtas_score_map: {
        Args: { _keys: string[]; _scores: Json }
        Returns: boolean
      }
      join_partnerships: {
        Args: { consent: Json; display_name?: string; member_type: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user" | "individual" | "cbt" | "company"
      billing_model: "monthly" | "annual" | "campaign" | "cpc"
      campaign_status:
        | "pending_payment"
        | "active"
        | "paused"
        | "suspended"
        | "payment_failed"
        | "cancelled"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_role: ["admin", "moderator", "user", "individual", "cbt", "company"],
      billing_model: ["monthly", "annual", "campaign", "cpc"],
      campaign_status: [
        "pending_payment",
        "active",
        "paused",
        "suspended",
        "payment_failed",
        "cancelled",
      ],
    },
  },
} as const
