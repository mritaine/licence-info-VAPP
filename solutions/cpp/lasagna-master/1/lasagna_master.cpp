#include "lasagna_master.h"
#include <vector>
#include <string>

namespace lasagna_master {

    int preparationTime(std::vector<std::string>layers,int average){
        return average * layers.size();
    }
    
    amount quantities(std::vector<std::string>layers){
        int noodles = 0;
        double sauce = 0;
        for ( std::string word : layers){
            if (word == "sauce"){
                sauce += 0.2;
            }
            if (word == "noodles"){
                noodles += 50;
            }
        }
        return amount(noodles,sauce);
    }
    void addSecretIngredient(std::vector<std::string>& myList,std::vector<std::string>const& friendsList){
        myList.back() = friendsList.back();
    }
    
    void addSecretIngredient(std::vector<std::string>& myList,std::string const& secretIngredient){
        myList.back() = secretIngredient;
    }
    
    std::vector<double> scaleRecipe(std::vector<double>const& unscaled, int people){
        double multiplier = people / 2.0;
        std::vector<double> scaled;
        for (double x : unscaled){
            double quantity = x * multiplier;
            scaled.push_back(quantity);
        }
        return scaled;
    }
}  