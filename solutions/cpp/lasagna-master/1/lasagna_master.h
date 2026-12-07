#pragma once
#include <vector>
#include <string>

namespace lasagna_master {

    
struct amount {
    int noodles;
    double sauce;
    amount (int n, double s) : noodles(n), sauce(s) {}
};
int preparationTime(std::vector<std::string>layers,int average = 2);
amount quantities(std::vector<std::string>layers);
void addSecretIngredient(std::vector<std::string>& myList,std::vector<std::string>const& friendsList);
void addSecretIngredient(std::vector<std::string>& myList,std::string const& secretIgredient);
std::vector<double> scaleRecipe(std::vector<double>const& unscaled, int people);
} 
