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
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
