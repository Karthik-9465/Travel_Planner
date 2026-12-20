
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("wishlist", "0001_initial"),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            database_operations=[
                migrations.AddConstraint(
                    model_name="wishlist",
                    constraint=models.UniqueConstraint(
                        fields=("user", "destination"),
                        name="uniq_wishlist_user_dest",
                    ),
                ),
                migrations.AddConstraint(
                    model_name="wishlist",
                    constraint=models.UniqueConstraint(
                        fields=("user", "attraction"),
                        name="uniq_wishlist_user_attr",
                    ),
                ),
                migrations.AddConstraint(
                    model_name="wishlist",
                    constraint=models.UniqueConstraint(
                        fields=("user", "hotel"),
                        name="uniq_wishlist_user_hotel",
                    ),
                ),
            ],
            state_operations=[
                migrations.RemoveConstraint(
                    model_name="wishlist",
                    name="uniq_wishlist_user_dest",
                ),
                migrations.RemoveConstraint(
                    model_name="wishlist",
                    name="uniq_wishlist_user_attr",
                ),
                migrations.RemoveConstraint(
                    model_name="wishlist",
                    name="uniq_wishlist_user_hotel",
                ),
                migrations.AddConstraint(
                    model_name="wishlist",
                    constraint=models.UniqueConstraint(
                        fields=("user", "destination"),
                        name="uniq_wishlist_user_dest",
                    ),
                ),
                migrations.AddConstraint(
                    model_name="wishlist",
                    constraint=models.UniqueConstraint(
                        fields=("user", "attraction"),
                        name="uniq_wishlist_user_attr",
                    ),
                ),
                migrations.AddConstraint(
                    model_name="wishlist",
                    constraint=models.UniqueConstraint(
                        fields=("user", "hotel"),
                        name="uniq_wishlist_user_hotel",
                    ),
                ),
            ],
        ),
    ]
