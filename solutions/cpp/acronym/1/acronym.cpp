#include "acronym.h"
#include <string>

namespace acronym {
std::string clean(std::string base_string){
    std::string clean_string ="";
    std::string special = " -_,";
    std::string abc = "abcdefghijklmnopqrstuvwxyz";
    std::string ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    bool special_suit = false;
    for (unsigned long i = 0; i < base_string.length(); i++){
        if (special_suit && special.find(base_string[i]) != std::string::npos){
            continue;
        }
        else if (special.find(base_string[i]) != std::string::npos){
            clean_string.push_back(' ');
                special_suit = true;
        }
        else if (abc.find(base_string[i]) != std::string::npos){
            clean_string.push_back(base_string[i]-32);
            special_suit = false;
        }
        else if (ABC.find(base_string[i]) != std::string::npos){
            clean_string.push_back(base_string[i]);
            special_suit = false;
        }
    }
    return clean_string;
}
std::string acronym(std::string full_string){
    std::string clean_string = clean(full_string);
    bool first_letter = true;
    std::string acro;
    for (unsigned long i=0; i<clean_string.length();i++){
        if(first_letter){
            acro.push_back(clean_string[i]);
            first_letter = false;
        }
        else if(clean_string[i] == ' '){
            first_letter = true;
        }
    }
    return acro;
}
}
