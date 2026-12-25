import type { NutritionPlan } from '../types/models';

export const DEFAULT_NUTRITION_PLAN: NutritionPlan = {
  "schemaVersion": 1,
  "id": "plan-15day-3500kcal-egypt-ar",
  "name": "خطة وجبات التضخيم 15 يوماً (3,500 سعرة)",
  "description": "خطة تضخيم يومية ~3,500 سعرة بميزانية أقل من 2,000 ج.م | مقادير دقيقة بالجرام (جم) والمليلتر (مل) فقط | بدون سكر مضاف أو زيوت نباتية | تحضير سريع بالميكروويف أو بيض مسلوق/أومليت بدون زيت.",
  "currency": "ج.م",
  "dailyCalorieTarget": 3500,
  "budgetCap": 2000,
  "activeDayNumber": 1,
  "foods": [
    {
      "id": "food-oats",
      "name": "شوفان كامل الحبة",
      "unit": "جم",
      "caloriesPerUnit": 3.8,
      "proteinPerUnit": 0.13,
      "carbsPerUnit": 0.67,
      "fatPerUnit": 0.07,
      "notes": "380 سعرة / 100 جم (العبوة 500 جم ≈ 60 ج.م)"
    },
    {
      "id": "food-milk",
      "name": "حليب كامل الدسم (جهينة / بخيره)",
      "unit": "مل",
      "caloriesPerUnit": 0.62,
      "proteinPerUnit": 0.032,
      "carbsPerUnit": 0.048,
      "fatPerUnit": 0.033,
      "notes": "62 سعرة / 100 مل (يعادل ~124 سعرة لكل عبوة 200 مل)"
    },
    {
      "id": "food-pb",
      "name": "زبدة فول سوداني طبيعية (أبو عوف)",
      "unit": "جم",
      "caloriesPerUnit": 5.9,
      "proteinPerUnit": 0.25,
      "carbsPerUnit": 0.2,
      "fatPerUnit": 0.5,
      "notes": "590 سعرة / 100 جم (البرطمان 330 جم ≈ 125 ج.م)"
    },
    {
      "id": "food-honey",
      "name": "عسل نحل طبيعي خام",
      "unit": "جم",
      "caloriesPerUnit": 3.04,
      "proteinPerUnit": 0.0,
      "carbsPerUnit": 0.82,
      "fatPerUnit": 0.0,
      "notes": "304 سعرة / 100 جم (متوفر بالمنزل، 0 ج.م)"
    },
    {
      "id": "food-dates",
      "name": "بلح سيوي طري (بدون سكر مضاف)",
      "unit": "جم",
      "caloriesPerUnit": 2.82,
      "proteinPerUnit": 0.024,
      "carbsPerUnit": 0.75,
      "fatPerUnit": 0.004,
      "notes": "282 سعرة / 100 جم (بدون سكر مضاف)"
    },
    {
      "id": "food-cheese",
      "name": "جبنة طبيعية رودس جولد",
      "unit": "جم",
      "caloriesPerUnit": 2.7,
      "proteinPerUnit": 0.15,
      "carbsPerUnit": 0.03,
      "fatPerUnit": 0.22,
      "notes": "270 سعرة / 100 جم (طبيعية 100% بدون زيوت نباتية)"
    },
    {
      "id": "food-bread",
      "name": "عيش بلدي / شامي مصري",
      "unit": "جم",
      "caloriesPerUnit": 2.625,
      "proteinPerUnit": 0.09,
      "carbsPerUnit": 0.5375,
      "fatPerUnit": 0.0125,
      "notes": "262.5 سعرة / 100 جم (≈ 80 جم للرغيف / 210 سعرة)"
    },
    {
      "id": "food-eggs",
      "name": "بيض مسلوق / أومليت بدون زيت",
      "unit": "جم",
      "caloriesPerUnit": 1.44,
      "proteinPerUnit": 0.12,
      "carbsPerUnit": 0.01,
      "fatPerUnit": 0.1,
      "notes": "144 سعرة / 100 جم (≈ 50 جم للبيضة المتوسطة / 72 سعرة)"
    },
    {
      "id": "food-peanuts",
      "name": "فول سوداني محمص غير مملح مقشر",
      "unit": "جم",
      "caloriesPerUnit": 5.85,
      "proteinPerUnit": 0.26,
      "carbsPerUnit": 0.16,
      "fatPerUnit": 0.49,
      "notes": "585 سعرة / 100 جم (محمص سادة بدون ملح)"
    },
    {
      "id": "food-bechamel",
      "name": "مكرونة بشاميل بيتي",
      "unit": "جم",
      "caloriesPerUnit": 2.0,
      "proteinPerUnit": 0.084444,
      "carbsPerUnit": 0.2,
      "fatPerUnit": 0.093333,
      "notes": "200 سعرة / 100 جم (≈ 225 جم للقطعة / 450 سعرة، تحضير منزلي)"
    },
    {
      "id": "food-pane",
      "name": "فراخ بانيه بيتي",
      "unit": "جم",
      "caloriesPerUnit": 2.5,
      "proteinPerUnit": 0.26,
      "carbsPerUnit": 0.1,
      "fatPerUnit": 0.112,
      "notes": "250 سعرة / 100 جم (≈ 625 سعرة لكل 250 جم، تحضير منزلي)"
    },
    {
      "id": "food-rice",
      "name": "أرز أبيض مطبوخ",
      "unit": "جم",
      "caloriesPerUnit": 1.3,
      "proteinPerUnit": 0.0275,
      "carbsPerUnit": 0.28,
      "fatPerUnit": 0.0025,
      "notes": "130 سعرة / 100 جم (≈ 400 جم للطبق / 520 سعرة — أول 3 أيام مجاناً من المنزل ثم 20 ج.م)"
    },
    {
      "id": "food-spinach",
      "name": "سبانخ مطبوخة بيتي",
      "unit": "جم",
      "caloriesPerUnit": 0.25,
      "proteinPerUnit": 0.02,
      "carbsPerUnit": 0.03,
      "fatPerUnit": 0.005,
      "notes": "25 سعرة / 100 جم (≈ 200 جم للحصة / 50 سعرة، تحضير منزلي)"
    },
    {
      "id": "food-koshary",
      "name": "كشري مصري",
      "unit": "جم",
      "caloriesPerUnit": 1.68,
      "proteinPerUnit": 0.052,
      "carbsPerUnit": 0.29,
      "fatPerUnit": 0.034,
      "notes": "168 سعرة / 100 جم (≈ 500 جم للطبق / 840 سعرة / ~40 ج.م)"
    },
    {
      "id": "food-shawarma-lg",
      "name": "شاورما (حجم كبير)",
      "unit": "جم",
      "caloriesPerUnit": 2.225,
      "proteinPerUnit": 0.115,
      "carbsPerUnit": 0.195,
      "fatPerUnit": 0.105,
      "notes": "222.5 سعرة / 100 جم (≈ 400 جم للساندوتش الكبير / 890 سعرة / 100 ج.م)"
    },
    {
      "id": "food-shawarma-md",
      "name": "شاورما (حجم وسط)",
      "unit": "جم",
      "caloriesPerUnit": 2.214286,
      "proteinPerUnit": 0.114286,
      "carbsPerUnit": 0.194286,
      "fatPerUnit": 0.102857,
      "notes": "221.4 سعرة / 100 جم (≈ 350 جم للساندوتش الوسط / 775 سعرة / 80 ج.م)"
    },
    {
      "id": "food-pizza",
      "name": "بيتزا وسط",
      "unit": "جم",
      "caloriesPerUnit": 2.8,
      "proteinPerUnit": 0.112727,
      "carbsPerUnit": 0.318182,
      "fatPerUnit": 0.116364,
      "notes": "280 سعرة / 100 جم (≈ 550 جم للبيتزا الوسط الكاملة / 1,540 سعرة / ~150 ج.م)"
    }
  ],
  "days": [
    {
      "dayNumber": 1,
      "title": "مكرونة بشاميل بيتي",
      "items": [
        {
          "id": "d1-m1",
          "mealType": "breakfast",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف دقيقتين مع الحليب",
          "completed": false
        },
        {
          "id": "d1-m2",
          "mealType": "breakfast",
          "foodId": "food-milk",
          "quantity": 200,
          "notes": "≈ عبوة كاملة (200 مل) — تُخلط مع الشوفان",
          "completed": false
        },
        {
          "id": "d1-m3",
          "mealType": "breakfast",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان الدافئ",
          "completed": false
        },
        {
          "id": "d1-m4",
          "mealType": "breakfast",
          "foodId": "food-honey",
          "quantity": 20,
          "notes": "≈ ملعقة كبيرة — للتحلية الطبيعية",
          "completed": false
        },
        {
          "id": "d1-m5",
          "mealType": "breakfast",
          "foodId": "food-cheese",
          "quantity": 25,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d1-m6",
          "mealType": "breakfast",
          "foodId": "food-bread",
          "quantity": 160,
          "notes": "≈ رغيفان بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d1-m7",
          "mealType": "lunch",
          "foodId": "food-bechamel",
          "quantity": 450,
          "notes": "≈ قطعتان — تُسخّن في الميكروويف (تحضير منزلي)",
          "completed": false
        },
        {
          "id": "d1-m8",
          "mealType": "dinner",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف مع ماء دافئ",
          "completed": false
        },
        {
          "id": "d1-m9",
          "mealType": "dinner",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d1-m10",
          "mealType": "dinner",
          "foodId": "food-honey",
          "quantity": 15,
          "notes": "≈ ملعقة متوسطة — مع الشوفان",
          "completed": false
        },
        {
          "id": "d1-m11",
          "mealType": "dinner",
          "foodId": "food-cheese",
          "quantity": 25,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d1-m12",
          "mealType": "dinner",
          "foodId": "food-bread",
          "quantity": 160,
          "notes": "≈ رغيفان بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d1-m13",
          "mealType": "snack",
          "foodId": "food-dates",
          "quantity": 55,
          "notes": "≈ 5–6 تمرات — سناك بين الوجبات",
          "completed": false
        },
        {
          "id": "d1-m14",
          "mealType": "snack",
          "foodId": "food-peanuts",
          "quantity": 85,
          "notes": "تُقسّم على حفنتين بين الوجبات",
          "completed": false
        }
      ]
    },
    {
      "dayNumber": 2,
      "title": "مكرونة بشاميل بيتي",
      "items": [
        {
          "id": "d2-m1",
          "mealType": "breakfast",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف دقيقتين مع الحليب",
          "completed": false
        },
        {
          "id": "d2-m2",
          "mealType": "breakfast",
          "foodId": "food-milk",
          "quantity": 200,
          "notes": "≈ عبوة كاملة (200 مل) — تُخلط مع الشوفان",
          "completed": false
        },
        {
          "id": "d2-m3",
          "mealType": "breakfast",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان الدافئ",
          "completed": false
        },
        {
          "id": "d2-m4",
          "mealType": "breakfast",
          "foodId": "food-honey",
          "quantity": 20,
          "notes": "≈ ملعقة كبيرة — للتحلية الطبيعية",
          "completed": false
        },
        {
          "id": "d2-m5",
          "mealType": "breakfast",
          "foodId": "food-cheese",
          "quantity": 25,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d2-m6",
          "mealType": "breakfast",
          "foodId": "food-bread",
          "quantity": 160,
          "notes": "≈ رغيفان بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d2-m7",
          "mealType": "lunch",
          "foodId": "food-bechamel",
          "quantity": 450,
          "notes": "≈ قطعتان — تُسخّن في الميكروويف (تحضير منزلي)",
          "completed": false
        },
        {
          "id": "d2-m8",
          "mealType": "dinner",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف مع ماء دافئ",
          "completed": false
        },
        {
          "id": "d2-m9",
          "mealType": "dinner",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d2-m10",
          "mealType": "dinner",
          "foodId": "food-honey",
          "quantity": 15,
          "notes": "≈ ملعقة متوسطة — مع الشوفان",
          "completed": false
        },
        {
          "id": "d2-m11",
          "mealType": "dinner",
          "foodId": "food-cheese",
          "quantity": 25,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d2-m12",
          "mealType": "dinner",
          "foodId": "food-bread",
          "quantity": 160,
          "notes": "≈ رغيفان بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d2-m13",
          "mealType": "snack",
          "foodId": "food-dates",
          "quantity": 55,
          "notes": "≈ 5–6 تمرات — سناك بين الوجبات",
          "completed": false
        },
        {
          "id": "d2-m14",
          "mealType": "snack",
          "foodId": "food-peanuts",
          "quantity": 85,
          "notes": "تُقسّم على حفنتين بين الوجبات",
          "completed": false
        }
      ]
    },
    {
      "dayNumber": 3,
      "title": "مكرونة بشاميل بيتي",
      "items": [
        {
          "id": "d3-m1",
          "mealType": "breakfast",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف دقيقتين مع الحليب",
          "completed": false
        },
        {
          "id": "d3-m2",
          "mealType": "breakfast",
          "foodId": "food-milk",
          "quantity": 200,
          "notes": "≈ عبوة كاملة (200 مل) — تُخلط مع الشوفان",
          "completed": false
        },
        {
          "id": "d3-m3",
          "mealType": "breakfast",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان الدافئ",
          "completed": false
        },
        {
          "id": "d3-m4",
          "mealType": "breakfast",
          "foodId": "food-honey",
          "quantity": 20,
          "notes": "≈ ملعقة كبيرة — للتحلية الطبيعية",
          "completed": false
        },
        {
          "id": "d3-m5",
          "mealType": "breakfast",
          "foodId": "food-cheese",
          "quantity": 25,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d3-m6",
          "mealType": "breakfast",
          "foodId": "food-bread",
          "quantity": 160,
          "notes": "≈ رغيفان بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d3-m7",
          "mealType": "lunch",
          "foodId": "food-bechamel",
          "quantity": 450,
          "notes": "≈ قطعتان — تُسخّن في الميكروويف (تحضير منزلي)",
          "completed": false
        },
        {
          "id": "d3-m8",
          "mealType": "dinner",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف مع ماء دافئ",
          "completed": false
        },
        {
          "id": "d3-m9",
          "mealType": "dinner",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d3-m10",
          "mealType": "dinner",
          "foodId": "food-honey",
          "quantity": 15,
          "notes": "≈ ملعقة متوسطة — مع الشوفان",
          "completed": false
        },
        {
          "id": "d3-m11",
          "mealType": "dinner",
          "foodId": "food-cheese",
          "quantity": 25,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d3-m12",
          "mealType": "dinner",
          "foodId": "food-bread",
          "quantity": 160,
          "notes": "≈ رغيفان بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d3-m13",
          "mealType": "snack",
          "foodId": "food-dates",
          "quantity": 55,
          "notes": "≈ 5–6 تمرات — سناك بين الوجبات",
          "completed": false
        },
        {
          "id": "d3-m14",
          "mealType": "snack",
          "foodId": "food-peanuts",
          "quantity": 85,
          "notes": "تُقسّم على حفنتين بين الوجبات",
          "completed": false
        }
      ]
    },
    {
      "dayNumber": 4,
      "title": "بانيه بيتي + أرز مجاني وسبانخ",
      "items": [
        {
          "id": "d4-m1",
          "mealType": "breakfast",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف دقيقتين مع الحليب",
          "completed": false
        },
        {
          "id": "d4-m2",
          "mealType": "breakfast",
          "foodId": "food-milk",
          "quantity": 200,
          "notes": "≈ عبوة كاملة (200 مل) — تُخلط مع الشوفان",
          "completed": false
        },
        {
          "id": "d4-m3",
          "mealType": "breakfast",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d4-m4",
          "mealType": "breakfast",
          "foodId": "food-honey",
          "quantity": 20,
          "notes": "≈ ملعقة كبيرة — للتحلية الطبيعية",
          "completed": false
        },
        {
          "id": "d4-m5",
          "mealType": "breakfast",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "ساندوتش جبنة طبيعية",
          "completed": false
        },
        {
          "id": "d4-m6",
          "mealType": "breakfast",
          "foodId": "food-bread",
          "quantity": 120,
          "notes": "≈ رغيف ونصف بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d4-m7",
          "mealType": "lunch",
          "foodId": "food-pane",
          "quantity": 250,
          "notes": "تُسخّن في الميكروويف — تحضير منزلي",
          "completed": false
        },
        {
          "id": "d4-m8",
          "mealType": "lunch",
          "foodId": "food-rice",
          "quantity": 400,
          "notes": "≈ طبق أرز مطبوخ (متوفر مجاناً من المنزل أول 3 أيام)",
          "completed": false
        },
        {
          "id": "d4-m9",
          "mealType": "lunch",
          "foodId": "food-spinach",
          "quantity": 200,
          "notes": "≈ ثلث العلبة — يُسخّن في الميكروويف (تحضير منزلي)",
          "completed": false
        },
        {
          "id": "d4-m10",
          "mealType": "dinner",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف مع ماء دافئ",
          "completed": false
        },
        {
          "id": "d4-m11",
          "mealType": "dinner",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d4-m12",
          "mealType": "dinner",
          "foodId": "food-honey",
          "quantity": 15,
          "notes": "≈ ملعقة متوسطة — مع الشوفان",
          "completed": false
        },
        {
          "id": "d4-m13",
          "mealType": "dinner",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "ساندوتش جبنة طبيعية",
          "completed": false
        },
        {
          "id": "d4-m14",
          "mealType": "dinner",
          "foodId": "food-bread",
          "quantity": 120,
          "notes": "≈ رغيف ونصف بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d4-m15",
          "mealType": "snack",
          "foodId": "food-dates",
          "quantity": 55,
          "notes": "≈ 5–6 تمرات — سناك بين الوجبات",
          "completed": false
        },
        {
          "id": "d4-m16",
          "mealType": "snack",
          "foodId": "food-peanuts",
          "quantity": 60,
          "notes": "حفنتان صغيرتان بين الوجبات",
          "completed": false
        }
      ]
    },
    {
      "dayNumber": 5,
      "title": "بانيه بيتي + أرز مجاني وسبانخ",
      "items": [
        {
          "id": "d5-m1",
          "mealType": "breakfast",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف دقيقتين مع الحليب",
          "completed": false
        },
        {
          "id": "d5-m2",
          "mealType": "breakfast",
          "foodId": "food-milk",
          "quantity": 200,
          "notes": "≈ عبوة كاملة (200 مل) — تُخلط مع الشوفان",
          "completed": false
        },
        {
          "id": "d5-m3",
          "mealType": "breakfast",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d5-m4",
          "mealType": "breakfast",
          "foodId": "food-honey",
          "quantity": 20,
          "notes": "≈ ملعقة كبيرة — للتحلية الطبيعية",
          "completed": false
        },
        {
          "id": "d5-m5",
          "mealType": "breakfast",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "ساندوتش جبنة طبيعية",
          "completed": false
        },
        {
          "id": "d5-m6",
          "mealType": "breakfast",
          "foodId": "food-bread",
          "quantity": 120,
          "notes": "≈ رغيف ونصف بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d5-m7",
          "mealType": "lunch",
          "foodId": "food-pane",
          "quantity": 250,
          "notes": "تُسخّن في الميكروويف — تحضير منزلي",
          "completed": false
        },
        {
          "id": "d5-m8",
          "mealType": "lunch",
          "foodId": "food-rice",
          "quantity": 400,
          "notes": "≈ طبق أرز مطبوخ (متوفر مجاناً من المنزل أول 3 أيام)",
          "completed": false
        },
        {
          "id": "d5-m9",
          "mealType": "lunch",
          "foodId": "food-spinach",
          "quantity": 200,
          "notes": "≈ ثلث العلبة — يُسخّن في الميكروويف (تحضير منزلي)",
          "completed": false
        },
        {
          "id": "d5-m10",
          "mealType": "dinner",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف مع ماء دافئ",
          "completed": false
        },
        {
          "id": "d5-m11",
          "mealType": "dinner",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d5-m12",
          "mealType": "dinner",
          "foodId": "food-honey",
          "quantity": 15,
          "notes": "≈ ملعقة متوسطة — مع الشوفان",
          "completed": false
        },
        {
          "id": "d5-m13",
          "mealType": "dinner",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "ساندوتش جبنة طبيعية",
          "completed": false
        },
        {
          "id": "d5-m14",
          "mealType": "dinner",
          "foodId": "food-bread",
          "quantity": 120,
          "notes": "≈ رغيف ونصف بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d5-m15",
          "mealType": "snack",
          "foodId": "food-dates",
          "quantity": 55,
          "notes": "≈ 5–6 تمرات — سناك بين الوجبات",
          "completed": false
        },
        {
          "id": "d5-m16",
          "mealType": "snack",
          "foodId": "food-peanuts",
          "quantity": 60,
          "notes": "حفنتان صغيرتان بين الوجبات",
          "completed": false
        }
      ]
    },
    {
      "dayNumber": 6,
      "title": "بانيه بيتي + أرز مجاني وسبانخ",
      "items": [
        {
          "id": "d6-m1",
          "mealType": "breakfast",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف دقيقتين مع الحليب",
          "completed": false
        },
        {
          "id": "d6-m2",
          "mealType": "breakfast",
          "foodId": "food-milk",
          "quantity": 200,
          "notes": "≈ عبوة كاملة (200 مل) — تُخلط مع الشوفان",
          "completed": false
        },
        {
          "id": "d6-m3",
          "mealType": "breakfast",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d6-m4",
          "mealType": "breakfast",
          "foodId": "food-honey",
          "quantity": 20,
          "notes": "≈ ملعقة كبيرة — للتحلية الطبيعية",
          "completed": false
        },
        {
          "id": "d6-m5",
          "mealType": "breakfast",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "ساندوتش جبنة طبيعية",
          "completed": false
        },
        {
          "id": "d6-m6",
          "mealType": "breakfast",
          "foodId": "food-bread",
          "quantity": 120,
          "notes": "≈ رغيف ونصف بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d6-m7",
          "mealType": "lunch",
          "foodId": "food-pane",
          "quantity": 250,
          "notes": "تُسخّن في الميكروويف — تحضير منزلي",
          "completed": false
        },
        {
          "id": "d6-m8",
          "mealType": "lunch",
          "foodId": "food-rice",
          "quantity": 400,
          "notes": "≈ طبق أرز مطبوخ (متوفر مجاناً من المنزل أول 3 أيام)",
          "completed": false
        },
        {
          "id": "d6-m9",
          "mealType": "lunch",
          "foodId": "food-spinach",
          "quantity": 200,
          "notes": "≈ ثلث العلبة — يُسخّن في الميكروويف (تحضير منزلي)",
          "completed": false
        },
        {
          "id": "d6-m10",
          "mealType": "dinner",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف مع ماء دافئ",
          "completed": false
        },
        {
          "id": "d6-m11",
          "mealType": "dinner",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d6-m12",
          "mealType": "dinner",
          "foodId": "food-honey",
          "quantity": 15,
          "notes": "≈ ملعقة متوسطة — مع الشوفان",
          "completed": false
        },
        {
          "id": "d6-m13",
          "mealType": "dinner",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "ساندوتش جبنة طبيعية",
          "completed": false
        },
        {
          "id": "d6-m14",
          "mealType": "dinner",
          "foodId": "food-bread",
          "quantity": 120,
          "notes": "≈ رغيف ونصف بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d6-m15",
          "mealType": "snack",
          "foodId": "food-dates",
          "quantity": 55,
          "notes": "≈ 5–6 تمرات — سناك بين الوجبات",
          "completed": false
        },
        {
          "id": "d6-m16",
          "mealType": "snack",
          "foodId": "food-peanuts",
          "quantity": 60,
          "notes": "حفنتان صغيرتان بين الوجبات",
          "completed": false
        }
      ]
    },
    {
      "dayNumber": 7,
      "title": "آخر وجبة بانيه بيتي + أرز جاهز (400 جم)",
      "items": [
        {
          "id": "d7-m1",
          "mealType": "breakfast",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف دقيقتين مع الحليب",
          "completed": false
        },
        {
          "id": "d7-m2",
          "mealType": "breakfast",
          "foodId": "food-milk",
          "quantity": 200,
          "notes": "≈ عبوة كاملة (200 مل) — تُخلط مع الشوفان",
          "completed": false
        },
        {
          "id": "d7-m3",
          "mealType": "breakfast",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d7-m4",
          "mealType": "breakfast",
          "foodId": "food-honey",
          "quantity": 20,
          "notes": "≈ ملعقة كبيرة — للتحلية الطبيعية",
          "completed": false
        },
        {
          "id": "d7-m5",
          "mealType": "breakfast",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "ساندوتش جبنة طبيعية",
          "completed": false
        },
        {
          "id": "d7-m6",
          "mealType": "breakfast",
          "foodId": "food-bread",
          "quantity": 120,
          "notes": "≈ رغيف ونصف بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d7-m7",
          "mealType": "lunch",
          "foodId": "food-pane",
          "quantity": 250,
          "notes": "آخر حصة من المخزون — تُسخّن في الميكروويف (تحضير منزلي)",
          "completed": false
        },
        {
          "id": "d7-m8",
          "mealType": "lunch",
          "foodId": "food-rice",
          "quantity": 400,
          "notes": "≈ طبق أرز جاهز (20 ج.م)",
          "completed": false
        },
        {
          "id": "d7-m9",
          "mealType": "dinner",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف مع ماء دافئ",
          "completed": false
        },
        {
          "id": "d7-m10",
          "mealType": "dinner",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d7-m11",
          "mealType": "dinner",
          "foodId": "food-honey",
          "quantity": 15,
          "notes": "≈ ملعقة متوسطة — مع الشوفان",
          "completed": false
        },
        {
          "id": "d7-m12",
          "mealType": "dinner",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "ساندوتش جبنة طبيعية",
          "completed": false
        },
        {
          "id": "d7-m13",
          "mealType": "dinner",
          "foodId": "food-bread",
          "quantity": 120,
          "notes": "≈ رغيف ونصف بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d7-m14",
          "mealType": "snack",
          "foodId": "food-dates",
          "quantity": 55,
          "notes": "≈ 5–6 تمرات — سناك بين الوجبات",
          "completed": false
        },
        {
          "id": "d7-m15",
          "mealType": "snack",
          "foodId": "food-peanuts",
          "quantity": 70,
          "notes": "حفنتان صغيرتان بين الوجبات",
          "completed": false
        }
      ]
    },
    {
      "dayNumber": 8,
      "title": "كشري جاهز + إفطار بيض",
      "items": [
        {
          "id": "d8-m1",
          "mealType": "breakfast",
          "foodId": "food-eggs",
          "quantity": 200,
          "notes": "≈ 4 بيضات متوسطة — مسلوقة أو أومليت في طاسة غير لاصقة بدون زيت",
          "completed": false
        },
        {
          "id": "d8-m2",
          "mealType": "breakfast",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d8-m3",
          "mealType": "breakfast",
          "foodId": "food-bread",
          "quantity": 120,
          "notes": "≈ رغيف ونصف بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d8-m4",
          "mealType": "lunch",
          "foodId": "food-koshary",
          "quantity": 500,
          "notes": "≈ طبق كشري جاهز (~40 ج.م)",
          "completed": false
        },
        {
          "id": "d8-m5",
          "mealType": "dinner",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف مع ماء دافئ",
          "completed": false
        },
        {
          "id": "d8-m6",
          "mealType": "dinner",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d8-m7",
          "mealType": "dinner",
          "foodId": "food-honey",
          "quantity": 15,
          "notes": "≈ ملعقة متوسطة — مع الشوفان",
          "completed": false
        },
        {
          "id": "d8-m8",
          "mealType": "dinner",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d8-m9",
          "mealType": "dinner",
          "foodId": "food-bread",
          "quantity": 120,
          "notes": "≈ رغيف ونصف بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d8-m10",
          "mealType": "snack",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "وجبة خفيفة بين الغداء والعشاء مع الحليب في الميكروويف",
          "completed": false
        },
        {
          "id": "d8-m11",
          "mealType": "snack",
          "foodId": "food-milk",
          "quantity": 200,
          "notes": "≈ عبوة كاملة (200 مل) — تُخلط مع الشوفان",
          "completed": false
        },
        {
          "id": "d8-m12",
          "mealType": "snack",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d8-m13",
          "mealType": "snack",
          "foodId": "food-honey",
          "quantity": 20,
          "notes": "≈ ملعقة كبيرة — للتحلية الطبيعية",
          "completed": false
        },
        {
          "id": "d8-m14",
          "mealType": "snack",
          "foodId": "food-dates",
          "quantity": 55,
          "notes": "≈ 5–6 تمرات — على مدار اليوم",
          "completed": false
        },
        {
          "id": "d8-m15",
          "mealType": "snack",
          "foodId": "food-peanuts",
          "quantity": 75,
          "notes": "حفنتان صغيرتان بين الوجبات",
          "completed": false
        }
      ]
    },
    {
      "dayNumber": 9,
      "title": "كشري جاهز + إفطار بيض",
      "items": [
        {
          "id": "d9-m1",
          "mealType": "breakfast",
          "foodId": "food-eggs",
          "quantity": 200,
          "notes": "≈ 4 بيضات متوسطة — مسلوقة أو أومليت في طاسة غير لاصقة بدون زيت",
          "completed": false
        },
        {
          "id": "d9-m2",
          "mealType": "breakfast",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d9-m3",
          "mealType": "breakfast",
          "foodId": "food-bread",
          "quantity": 120,
          "notes": "≈ رغيف ونصف بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d9-m4",
          "mealType": "lunch",
          "foodId": "food-koshary",
          "quantity": 500,
          "notes": "≈ طبق كشري جاهز (~40 ج.م)",
          "completed": false
        },
        {
          "id": "d9-m5",
          "mealType": "dinner",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف مع ماء دافئ",
          "completed": false
        },
        {
          "id": "d9-m6",
          "mealType": "dinner",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d9-m7",
          "mealType": "dinner",
          "foodId": "food-honey",
          "quantity": 15,
          "notes": "≈ ملعقة متوسطة — مع الشوفان",
          "completed": false
        },
        {
          "id": "d9-m8",
          "mealType": "dinner",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d9-m9",
          "mealType": "dinner",
          "foodId": "food-bread",
          "quantity": 120,
          "notes": "≈ رغيف ونصف بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d9-m10",
          "mealType": "snack",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "وجبة خفيفة بين الغداء والعشاء مع الحليب في الميكروويف",
          "completed": false
        },
        {
          "id": "d9-m11",
          "mealType": "snack",
          "foodId": "food-milk",
          "quantity": 200,
          "notes": "≈ عبوة كاملة (200 مل) — تُخلط مع الشوفان",
          "completed": false
        },
        {
          "id": "d9-m12",
          "mealType": "snack",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d9-m13",
          "mealType": "snack",
          "foodId": "food-honey",
          "quantity": 20,
          "notes": "≈ ملعقة كبيرة — للتحلية الطبيعية",
          "completed": false
        },
        {
          "id": "d9-m14",
          "mealType": "snack",
          "foodId": "food-dates",
          "quantity": 55,
          "notes": "≈ 5–6 تمرات — على مدار اليوم",
          "completed": false
        },
        {
          "id": "d9-m15",
          "mealType": "snack",
          "foodId": "food-peanuts",
          "quantity": 75,
          "notes": "حفنتان صغيرتان بين الوجبات",
          "completed": false
        }
      ]
    },
    {
      "dayNumber": 10,
      "title": "كشري جاهز + إفطار بيض",
      "items": [
        {
          "id": "d10-m1",
          "mealType": "breakfast",
          "foodId": "food-eggs",
          "quantity": 200,
          "notes": "≈ 4 بيضات متوسطة — مسلوقة أو أومليت في طاسة غير لاصقة بدون زيت",
          "completed": false
        },
        {
          "id": "d10-m2",
          "mealType": "breakfast",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d10-m3",
          "mealType": "breakfast",
          "foodId": "food-bread",
          "quantity": 120,
          "notes": "≈ رغيف ونصف بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d10-m4",
          "mealType": "lunch",
          "foodId": "food-koshary",
          "quantity": 500,
          "notes": "≈ طبق كشري جاهز (~40 ج.م)",
          "completed": false
        },
        {
          "id": "d10-m5",
          "mealType": "dinner",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف مع ماء دافئ",
          "completed": false
        },
        {
          "id": "d10-m6",
          "mealType": "dinner",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d10-m7",
          "mealType": "dinner",
          "foodId": "food-honey",
          "quantity": 15,
          "notes": "≈ ملعقة متوسطة — مع الشوفان",
          "completed": false
        },
        {
          "id": "d10-m8",
          "mealType": "dinner",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d10-m9",
          "mealType": "dinner",
          "foodId": "food-bread",
          "quantity": 120,
          "notes": "≈ رغيف ونصف بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d10-m10",
          "mealType": "snack",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "وجبة خفيفة بين الغداء والعشاء مع الحليب في الميكروويف",
          "completed": false
        },
        {
          "id": "d10-m11",
          "mealType": "snack",
          "foodId": "food-milk",
          "quantity": 200,
          "notes": "≈ عبوة كاملة (200 مل) — تُخلط مع الشوفان",
          "completed": false
        },
        {
          "id": "d10-m12",
          "mealType": "snack",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d10-m13",
          "mealType": "snack",
          "foodId": "food-honey",
          "quantity": 20,
          "notes": "≈ ملعقة كبيرة — للتحلية الطبيعية",
          "completed": false
        },
        {
          "id": "d10-m14",
          "mealType": "snack",
          "foodId": "food-dates",
          "quantity": 55,
          "notes": "≈ 5–6 تمرات — على مدار اليوم",
          "completed": false
        },
        {
          "id": "d10-m15",
          "mealType": "snack",
          "foodId": "food-peanuts",
          "quantity": 75,
          "notes": "حفنتان صغيرتان بين الوجبات",
          "completed": false
        }
      ]
    },
    {
      "dayNumber": 11,
      "title": "كشري جاهز + إفطار بيض",
      "items": [
        {
          "id": "d11-m1",
          "mealType": "breakfast",
          "foodId": "food-eggs",
          "quantity": 200,
          "notes": "≈ 4 بيضات متوسطة — مسلوقة أو أومليت في طاسة غير لاصقة بدون زيت",
          "completed": false
        },
        {
          "id": "d11-m2",
          "mealType": "breakfast",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d11-m3",
          "mealType": "breakfast",
          "foodId": "food-bread",
          "quantity": 120,
          "notes": "≈ رغيف ونصف بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d11-m4",
          "mealType": "lunch",
          "foodId": "food-koshary",
          "quantity": 500,
          "notes": "≈ طبق كشري جاهز (~40 ج.م)",
          "completed": false
        },
        {
          "id": "d11-m5",
          "mealType": "dinner",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف مع ماء دافئ",
          "completed": false
        },
        {
          "id": "d11-m6",
          "mealType": "dinner",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d11-m7",
          "mealType": "dinner",
          "foodId": "food-honey",
          "quantity": 15,
          "notes": "≈ ملعقة متوسطة — مع الشوفان",
          "completed": false
        },
        {
          "id": "d11-m8",
          "mealType": "dinner",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d11-m9",
          "mealType": "dinner",
          "foodId": "food-bread",
          "quantity": 120,
          "notes": "≈ رغيف ونصف بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d11-m10",
          "mealType": "snack",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "وجبة خفيفة بين الغداء والعشاء مع الحليب في الميكروويف",
          "completed": false
        },
        {
          "id": "d11-m11",
          "mealType": "snack",
          "foodId": "food-milk",
          "quantity": 200,
          "notes": "≈ عبوة كاملة (200 مل) — تُخلط مع الشوفان",
          "completed": false
        },
        {
          "id": "d11-m12",
          "mealType": "snack",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d11-m13",
          "mealType": "snack",
          "foodId": "food-honey",
          "quantity": 20,
          "notes": "≈ ملعقة كبيرة — للتحلية الطبيعية",
          "completed": false
        },
        {
          "id": "d11-m14",
          "mealType": "snack",
          "foodId": "food-dates",
          "quantity": 55,
          "notes": "≈ 5–6 تمرات — على مدار اليوم",
          "completed": false
        },
        {
          "id": "d11-m15",
          "mealType": "snack",
          "foodId": "food-peanuts",
          "quantity": 75,
          "notes": "حفنتان صغيرتان بين الوجبات",
          "completed": false
        }
      ]
    },
    {
      "dayNumber": 12,
      "title": "شاورما كبير (400 جم) + إفطار بيض",
      "items": [
        {
          "id": "d12-m1",
          "mealType": "breakfast",
          "foodId": "food-eggs",
          "quantity": 200,
          "notes": "≈ 4 بيضات متوسطة — مسلوقة أو أومليت بدون زيت",
          "completed": false
        },
        {
          "id": "d12-m2",
          "mealType": "breakfast",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d12-m3",
          "mealType": "breakfast",
          "foodId": "food-bread",
          "quantity": 160,
          "notes": "≈ رغيفان بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d12-m4",
          "mealType": "lunch",
          "foodId": "food-shawarma-lg",
          "quantity": 400,
          "notes": "≈ ساندوتش شاورما كبير جاهز (100 ج.م)",
          "completed": false
        },
        {
          "id": "d12-m5",
          "mealType": "dinner",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف مع ماء دافئ",
          "completed": false
        },
        {
          "id": "d12-m6",
          "mealType": "dinner",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d12-m7",
          "mealType": "dinner",
          "foodId": "food-honey",
          "quantity": 15,
          "notes": "≈ ملعقة متوسطة — مع الشوفان",
          "completed": false
        },
        {
          "id": "d12-m8",
          "mealType": "dinner",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d12-m9",
          "mealType": "dinner",
          "foodId": "food-bread",
          "quantity": 160,
          "notes": "≈ رغيفان بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d12-m10",
          "mealType": "snack",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "وجبة خفيفة بين الوجبات مع الحليب في الميكروويف",
          "completed": false
        },
        {
          "id": "d12-m11",
          "mealType": "snack",
          "foodId": "food-milk",
          "quantity": 200,
          "notes": "≈ عبوة كاملة (200 مل) — تُخلط مع الشوفان",
          "completed": false
        },
        {
          "id": "d12-m12",
          "mealType": "snack",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d12-m13",
          "mealType": "snack",
          "foodId": "food-honey",
          "quantity": 20,
          "notes": "≈ ملعقة كبيرة — للتحلية الطبيعية",
          "completed": false
        },
        {
          "id": "d12-m14",
          "mealType": "snack",
          "foodId": "food-dates",
          "quantity": 55,
          "notes": "≈ 5–6 تمرات — على مدار اليوم",
          "completed": false
        },
        {
          "id": "d12-m15",
          "mealType": "snack",
          "foodId": "food-peanuts",
          "quantity": 30,
          "notes": "حفنة صغيرة بين الوجبات",
          "completed": false
        }
      ]
    },
    {
      "dayNumber": 13,
      "title": "شاورما كبير (400 جم) + إفطار بيض",
      "items": [
        {
          "id": "d13-m1",
          "mealType": "breakfast",
          "foodId": "food-eggs",
          "quantity": 200,
          "notes": "≈ 4 بيضات متوسطة — مسلوقة أو أومليت بدون زيت",
          "completed": false
        },
        {
          "id": "d13-m2",
          "mealType": "breakfast",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d13-m3",
          "mealType": "breakfast",
          "foodId": "food-bread",
          "quantity": 160,
          "notes": "≈ رغيفان بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d13-m4",
          "mealType": "lunch",
          "foodId": "food-shawarma-lg",
          "quantity": 400,
          "notes": "≈ ساندوتش شاورما كبير جاهز (100 ج.م)",
          "completed": false
        },
        {
          "id": "d13-m5",
          "mealType": "dinner",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف مع ماء دافئ",
          "completed": false
        },
        {
          "id": "d13-m6",
          "mealType": "dinner",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d13-m7",
          "mealType": "dinner",
          "foodId": "food-honey",
          "quantity": 15,
          "notes": "≈ ملعقة متوسطة — مع الشوفان",
          "completed": false
        },
        {
          "id": "d13-m8",
          "mealType": "dinner",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d13-m9",
          "mealType": "dinner",
          "foodId": "food-bread",
          "quantity": 160,
          "notes": "≈ رغيفان بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d13-m10",
          "mealType": "snack",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "وجبة خفيفة بين الوجبات مع الحليب في الميكروويف",
          "completed": false
        },
        {
          "id": "d13-m11",
          "mealType": "snack",
          "foodId": "food-milk",
          "quantity": 200,
          "notes": "≈ عبوة كاملة (200 مل) — تُخلط مع الشوفان",
          "completed": false
        },
        {
          "id": "d13-m12",
          "mealType": "snack",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d13-m13",
          "mealType": "snack",
          "foodId": "food-honey",
          "quantity": 20,
          "notes": "≈ ملعقة كبيرة — للتحلية الطبيعية",
          "completed": false
        },
        {
          "id": "d13-m14",
          "mealType": "snack",
          "foodId": "food-dates",
          "quantity": 55,
          "notes": "≈ 5–6 تمرات — على مدار اليوم",
          "completed": false
        },
        {
          "id": "d13-m15",
          "mealType": "snack",
          "foodId": "food-peanuts",
          "quantity": 30,
          "notes": "حفنة صغيرة بين الوجبات",
          "completed": false
        }
      ]
    },
    {
      "dayNumber": 14,
      "title": "شاورما وسط (350 جم) + إفطار بيض",
      "items": [
        {
          "id": "d14-m1",
          "mealType": "breakfast",
          "foodId": "food-eggs",
          "quantity": 200,
          "notes": "≈ 4 بيضات متوسطة — مسلوقة أو أومليت بدون زيت",
          "completed": false
        },
        {
          "id": "d14-m2",
          "mealType": "breakfast",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d14-m3",
          "mealType": "breakfast",
          "foodId": "food-bread",
          "quantity": 160,
          "notes": "≈ رغيفان بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d14-m4",
          "mealType": "lunch",
          "foodId": "food-shawarma-md",
          "quantity": 350,
          "notes": "≈ ساندوتش شاورما وسط جاهز (80 ج.م)",
          "completed": false
        },
        {
          "id": "d14-m5",
          "mealType": "dinner",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف مع ماء دافئ",
          "completed": false
        },
        {
          "id": "d14-m6",
          "mealType": "dinner",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d14-m7",
          "mealType": "dinner",
          "foodId": "food-honey",
          "quantity": 15,
          "notes": "≈ ملعقة متوسطة — مع الشوفان",
          "completed": false
        },
        {
          "id": "d14-m8",
          "mealType": "dinner",
          "foodId": "food-cheese",
          "quantity": 35,
          "notes": "تُفرد داخل الساندوتش",
          "completed": false
        },
        {
          "id": "d14-m9",
          "mealType": "dinner",
          "foodId": "food-bread",
          "quantity": 160,
          "notes": "≈ رغيفان بلدي/شامي — يُقدّم مع الوجبة",
          "completed": false
        },
        {
          "id": "d14-m10",
          "mealType": "snack",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "وجبة خفيفة بين الوجبات مع الحليب في الميكروويف",
          "completed": false
        },
        {
          "id": "d14-m11",
          "mealType": "snack",
          "foodId": "food-milk",
          "quantity": 200,
          "notes": "≈ عبوة كاملة (200 مل) — تُخلط مع الشوفان",
          "completed": false
        },
        {
          "id": "d14-m12",
          "mealType": "snack",
          "foodId": "food-pb",
          "quantity": 30,
          "notes": "≈ ملعقة ونصف كبيرة — تُقلّب مع الشوفان",
          "completed": false
        },
        {
          "id": "d14-m13",
          "mealType": "snack",
          "foodId": "food-honey",
          "quantity": 20,
          "notes": "≈ ملعقة كبيرة — للتحلية الطبيعية",
          "completed": false
        },
        {
          "id": "d14-m14",
          "mealType": "snack",
          "foodId": "food-dates",
          "quantity": 55,
          "notes": "≈ 5–6 تمرات — على مدار اليوم",
          "completed": false
        },
        {
          "id": "d14-m15",
          "mealType": "snack",
          "foodId": "food-peanuts",
          "quantity": 50,
          "notes": "حفنة متوسطة بين الوجبات",
          "completed": false
        }
      ]
    },
    {
      "dayNumber": 15,
      "title": "بيتزا وسط (550 جم — يوم المكافأة)",
      "items": [
        {
          "id": "d15-m1",
          "mealType": "breakfast",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف دقيقتين مع الحليب",
          "completed": false
        },
        {
          "id": "d15-m2",
          "mealType": "breakfast",
          "foodId": "food-milk",
          "quantity": 200,
          "notes": "≈ عبوة كاملة (200 مل) — تُخلط مع الشوفان",
          "completed": false
        },
        {
          "id": "d15-m3",
          "mealType": "breakfast",
          "foodId": "food-pb",
          "quantity": 25,
          "notes": "تُقلّب مع الشوفان أو تُفرد على الخبز",
          "completed": false
        },
        {
          "id": "d15-m4",
          "mealType": "breakfast",
          "foodId": "food-honey",
          "quantity": 20,
          "notes": "≈ ملعقة كبيرة — للتحلية الطبيعية",
          "completed": false
        },
        {
          "id": "d15-m5",
          "mealType": "breakfast",
          "foodId": "food-bread",
          "quantity": 80,
          "notes": "≈ رغيف واحد — مع قليل من زبدة الفول السوداني والعسل",
          "completed": false
        },
        {
          "id": "d15-m6",
          "mealType": "lunch",
          "foodId": "food-pizza",
          "quantity": 550,
          "notes": "≈ بيتزا وسط كاملة جاهزة (150 ج.م)",
          "completed": false
        },
        {
          "id": "d15-m7",
          "mealType": "dinner",
          "foodId": "food-oats",
          "quantity": 50,
          "notes": "يُسخّن في الميكروويف مع ماء دافئ",
          "completed": false
        },
        {
          "id": "d15-m8",
          "mealType": "dinner",
          "foodId": "food-pb",
          "quantity": 25,
          "notes": "تُقلّب مع الشوفان أو تُفرد على الخبز",
          "completed": false
        },
        {
          "id": "d15-m9",
          "mealType": "dinner",
          "foodId": "food-honey",
          "quantity": 15,
          "notes": "≈ ملعقة متوسطة — مع الشوفان",
          "completed": false
        },
        {
          "id": "d15-m10",
          "mealType": "dinner",
          "foodId": "food-bread",
          "quantity": 80,
          "notes": "≈ رغيف واحد — بدون جبنة لتقليل الدهون المشبعة",
          "completed": false
        },
        {
          "id": "d15-m11",
          "mealType": "snack",
          "foodId": "food-dates",
          "quantity": 55,
          "notes": "≈ 5–6 تمرات — سناك بين الوجبات",
          "completed": false
        },
        {
          "id": "d15-m12",
          "mealType": "snack",
          "foodId": "food-peanuts",
          "quantity": 80,
          "notes": "حفنتان بين الوجبات",
          "completed": false
        }
      ]
    }
  ],
  "shoppingList": [
    {
      "id": "shop-1",
      "name": "علب حليب كامل الدسم (عبوة 200 مل)",
      "category": "ألبان وأجبان",
      "linkedFoodId": "food-milk",
      "unit": "مل",
      "buyQuantity": 15,
      "unitPrice": 12,
      "notes": "15 عبوة × 200 مل = 3,000 مل (عبوة يومياً)",
      "purchased": false,
      "inHomeStock": false
    },
    {
      "id": "shop-2",
      "name": "شوفان كامل الحبة (كيس 500 جم)",
      "category": "حبوب وخبز",
      "linkedFoodId": "food-oats",
      "unit": "جم",
      "buyQuantity": 3,
      "unitPrice": 60,
      "notes": "3 أكياس × 500 جم = 1,500 جم (60 ج.م للكيس)",
      "purchased": false,
      "inHomeStock": false
    },
    {
      "id": "shop-3",
      "name": "زبدة فول سوداني أبو عوف (برطمان 330 جم)",
      "category": "دهون صحية وسناكس",
      "linkedFoodId": "food-pb",
      "unit": "جم",
      "buyQuantity": 3,
      "unitPrice": 125,
      "notes": "3 برطمانات = 990 جم (يتبقى ~100 جم للدورة القادمة)",
      "purchased": false,
      "inHomeStock": false
    },
    {
      "id": "shop-4",
      "name": "جبنة طبيعية رودس جولد (عبوة 500 جم)",
      "category": "ألبان وأجبان",
      "linkedFoodId": "food-cheese",
      "unit": "جم",
      "buyQuantity": 2,
      "unitPrice": 82,
      "notes": "عبوتان = 1,000 جم (يتبقى ~80 جم، بدون زيوت نباتية)",
      "purchased": false,
      "inHomeStock": false
    },
    {
      "id": "shop-5",
      "name": "بيض (كرتونة 30 بيضة)",
      "category": "بروتين",
      "linkedFoodId": "food-eggs",
      "unit": "جم",
      "buyQuantity": 1,
      "unitPrice": 120,
      "notes": "كرتونة واحدة (يُستخدم 28 بيضة خلال 7 أيام ويتبقى بيضتان)",
      "purchased": false,
      "inHomeStock": false
    },
    {
      "id": "shop-6",
      "name": "فول سوداني محمص غير مملح (1 كجم)",
      "category": "دهون صحية وسناكس",
      "linkedFoodId": "food-peanuts",
      "unit": "جم",
      "buyQuantity": 1,
      "unitPrice": 150,
      "notes": "1 كجم من المقلة/العطار (الاستهلاك الفعلي 995 جم)",
      "purchased": false,
      "inHomeStock": false
    },
    {
      "id": "shop-7",
      "name": "بلح سيوي طري بدون سكر مضاف (1 كجم)",
      "category": "دهون صحية وسناكس",
      "linkedFoodId": "food-dates",
      "unit": "جم",
      "buyQuantity": 1,
      "unitPrice": 60,
      "notes": "عبوة 1 كجم (يُستخدم 825 جم ويتبقى ~175 جم)",
      "purchased": false,
      "inHomeStock": false
    },
    {
      "id": "shop-8",
      "name": "عيش مصري بلدي/شامي (رغيف 80 جم)",
      "category": "حبوب وخبز",
      "linkedFoodId": "food-bread",
      "unit": "جم",
      "buyQuantity": 50,
      "unitPrice": 2,
      "notes": "50 رغيفاً (العيش المدعم يوفر ~90 ج.م)",
      "purchased": false,
      "inHomeStock": false
    },
    {
      "id": "shop-9",
      "name": "طبق أرز أبيض مطبوخ جاهز (400 جم)",
      "category": "غداء جاهز",
      "linkedFoodId": "food-rice",
      "unit": "جم",
      "buyQuantity": 1,
      "unitPrice": 20,
      "notes": "لليوم 7 فقط (أرز الأيام 4–6 مجاني من المنزل)",
      "purchased": false,
      "inHomeStock": false
    },
    {
      "id": "shop-10",
      "name": "طبق كشري جاهز (~500 جم)",
      "category": "غداء جاهز",
      "linkedFoodId": "food-koshary",
      "unit": "جم",
      "buyQuantity": 4,
      "unitPrice": 40,
      "notes": "الأيام 8–11 (4 أطباق × 40 ج.م)",
      "purchased": false,
      "inHomeStock": false
    },
    {
      "id": "shop-11",
      "name": "ساندوتش شاورما كبير (400 جم)",
      "category": "غداء جاهز",
      "linkedFoodId": "food-shawarma-lg",
      "unit": "جم",
      "buyQuantity": 2,
      "unitPrice": 100,
      "notes": "الأيام 12–13 (100 ج.م للساندوتش)",
      "purchased": false,
      "inHomeStock": false
    },
    {
      "id": "shop-12",
      "name": "ساندوتش شاورما وسط (350 جم)",
      "category": "غداء جاهز",
      "linkedFoodId": "food-shawarma-md",
      "unit": "جم",
      "buyQuantity": 1,
      "unitPrice": 80,
      "notes": "اليوم 14 (80 ج.م)",
      "purchased": false,
      "inHomeStock": false
    },
    {
      "id": "shop-13",
      "name": "بيتزا وسط كاملة (~550 جم)",
      "category": "غداء جاهز",
      "linkedFoodId": "food-pizza",
      "unit": "جم",
      "buyQuantity": 1,
      "unitPrice": 150,
      "notes": "اليوم 15 — يوم المكافأة (150 ج.م)",
      "purchased": false,
      "inHomeStock": false
    },
    {
      "id": "shop-14",
      "name": "عسل نحل طبيعي خام (متوفر بالمنزل)",
      "category": "مخزون المنزل",
      "linkedFoodId": "food-honey",
      "unit": "جم",
      "buyQuantity": 1,
      "unitPrice": 0,
      "notes": "متوفر بالمنزل — يُستخدم 525 جم (0 ج.م)",
      "purchased": true,
      "inHomeStock": true
    },
    {
      "id": "shop-15",
      "name": "صينية مكرونة بشاميل بيتي (6 قطع)",
      "category": "مخزون المنزل",
      "linkedFoodId": "food-bechamel",
      "unit": "جم",
      "buyQuantity": 6,
      "unitPrice": 0,
      "notes": "الأيام 1–3 — قطعتان يومياً (0 ج.م)",
      "purchased": true,
      "inHomeStock": true
    },
    {
      "id": "shop-16",
      "name": "فراخ بانيه بيتي (1 كجم)",
      "category": "مخزون المنزل",
      "linkedFoodId": "food-pane",
      "unit": "جم",
      "buyQuantity": 1,
      "unitPrice": 0,
      "notes": "الأيام 4–7 — 250 جم يومياً (0 ج.م)",
      "purchased": true,
      "inHomeStock": true
    },
    {
      "id": "shop-17",
      "name": "علبة سبانخ مطبوخة بيتي",
      "category": "مخزون المنزل",
      "linkedFoodId": "food-spinach",
      "unit": "جم",
      "buyQuantity": 1,
      "unitPrice": 0,
      "notes": "الأيام 4–6 — ثلث علبة يومياً (0 ج.م)",
      "purchased": true,
      "inHomeStock": true
    }
  ]
};

export function cloneNutritionPlan(plan: NutritionPlan = DEFAULT_NUTRITION_PLAN): NutritionPlan {
  return JSON.parse(JSON.stringify(plan)) as NutritionPlan;
}
