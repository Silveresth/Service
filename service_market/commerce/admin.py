from django.contrib import admin

from .models import Boutique, Commande, Course, LigneCommande, Livreur, Produit


@admin.register(Boutique)
class BoutiqueAdmin(admin.ModelAdmin):
    list_display = ('nom', 'proprietaire', 'ville', 'statut', 'date_creation')
    list_filter = ('statut', 'ville')
    search_fields = ('nom', 'proprietaire__username', 'telephone')


@admin.register(Produit)
class ProduitAdmin(admin.ModelAdmin):
    list_display = ('nom', 'boutique', 'categorie', 'prix', 'unite', 'stock', 'est_disponible')
    list_filter = ('categorie', 'est_disponible')
    search_fields = ('nom', 'boutique__nom')


class LigneInline(admin.TabularInline):
    model = LigneCommande
    extra = 0


@admin.register(Commande)
class CommandeAdmin(admin.ModelAdmin):
    list_display = ('id', 'client', 'boutique', 'statut', 'mode', 'total_produits', 'frais_livraison', 'date_creation')
    list_filter = ('statut', 'mode')
    inlines = [LigneInline]


@admin.register(Livreur)
class LivreurAdmin(admin.ModelAdmin):
    list_display = ('compte', 'vehicule', 'immatriculation', 'statut', 'disponible', 'date_inscription')
    list_filter = ('statut', 'vehicule', 'disponible')
    actions = ['valider']

    @admin.action(description='Valider les livreurs sélectionnés')
    def valider(self, request, queryset):
        queryset.update(statut='valide')


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ('id', 'type', 'demandeur', 'livreur', 'statut', 'prix', 'distance_km', 'date_creation')
    list_filter = ('statut', 'type')
