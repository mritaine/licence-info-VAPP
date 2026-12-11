#include "matching_brackets.h"
#include <string>

namespace matching_brackets {
std::string clean_string(std::string const& string){
    std::string accepted = "{[(]})";
    std::string new_string = "";
    for (unsigned long i =0; i < string.length(); i++){
        if(accepted.find(string[i]) !=std::string::npos){
            new_string += string[i];
        }
    }
    return new_string;
}
bool chop(std::string& string, int index0, int index1){
    if(string[index0] == '(' && string[index1] == ')'){
        string.erase(index0,2);
        return true;
    }
    else if(string[index0] == '[' && string[index1] == ']'){
        string.erase(index0,2);
        return true;
    }
    else if(string[index0] == '{' && string[index1] == '}'){
        string.erase(index0,2);
        return true;
    }
    else{
        return false;
    }
}
bool check(std::string string){
    std::string start = "{[(";
    std::string end = "])}";
    std::string new_string =clean_string(string);
    for (int i= 0; i+1 < static_cast<int>(new_string.length()); i++) {
        if (start.find(new_string[i+1]) != std::string::npos){
            continue;
        }
        else if (end.find(new_string[i+1]) != std::string::npos){
            if (!chop(new_string, i, i+1)){
                return false;
            }
            i = -1;
        }
    }
    return new_string == "";
}
}